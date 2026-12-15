# session-handler-caido

A tiny Caido plugin that keeps your session token fresh. You describe your
token request once; the plugin sends it every 5 minutes, extracts the token
from the response, and sets `Authorization: Bearer <TOKEN>` on matching requests.

## Quick start

1. Open `packages/backend/src/config.ts` (the only file you edit).
2. Paste your URL, headers and JSON body into `request`.
3. Set `tokenPath` to where the token lives in the response
   (`"accessToken"` or a dotted path like `"data.token"`).
4. Set `targetHosts` to the hosts that should receive the token.
5. `pnpm install && pnpm build`, then install `plugin_package.zip` in Caido
   (Plugins -> Install from file).
6. Caido Settings -> Upstream Plugins -> enable the plugin for your target domain.
   `onUpstream` only runs for domains enabled there.

Do not commit real credentials.

## Configuration guide (config.ts)

`config.ts` has three steps. Everything else is optional.

### Step 1: `request` (how to get a token)

The plugin sends this as a POST request every `refreshMinutes` (default 5).

- `url`: full URL of your token endpoint, e.g. `https://auth.example.com/api/auth/login`.
- `headers`: headers to send, e.g. `Content-Type` and, if your API needs it, `Origin`.
- `body`: your JSON body, written as a normal JavaScript object. Paste the fields your API expects.

```ts
request: {
  url: "https://auth.example.com/api/auth/login",
  headers: { "Content-Type": "application/json" },
  body: { username: "YOUR_USERNAME", password: "YOUR_PASSWORD" },
},
```

### Step 2: `tokenPath` (where the token is in the response)

The plugin parses the response as JSON and reads the value at this path.
Use dots to go into nested objects.

| Response body                      | tokenPath         |
|------------------------------------|-------------------|
| `{"accessToken":"abc"}`            | `"accessToken"`   |
| `{"data":{"token":"abc"}}`         | `"data.token"`    |
| `{"result":{"auth":{"jwt":"abc"}}}`| `"result.auth.jwt"` |

The value must be a string. If the path is missing, the plugin logs
`No token at "<path>"` in the plugin console and keeps the previous token.

### Step 3: `targetHosts` (who gets the header)

A list of exact hostnames (no scheme, no path). Requests to these hosts get
`Authorization: Bearer <TOKEN>` automatically. The auth host is always skipped.

```ts
targetHosts: ["api.example.com", "app.example.com"],
```

The plugin must also be enabled for these domains in Caido:
Settings -> Upstream Plugins.

### Optional settings

- `refreshMinutes`: how often to fetch a new token.
- `headerName`: header to set (default `Authorization`).
- `headerPrefix`: text before the token (default `"Bearer "`; use `""` for a raw token).

## Project structure

```
session-handler-caido/
├── caido.config.ts            Package metadata; generates manifest.json
├── package.json
├── pnpm-workspace.yaml
└── packages/backend/
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── config.ts          YOU EDIT THIS: request, tokenPath, hosts
        ├── token.ts           Request building, parsing, token storage
        └── index.ts           Timer and request hook
```

## What each function does

- `buildRequest()` (token.ts): turns `config.request` into a POST request with a JSON body.
- `readPath(obj, path)` (token.ts): reads a value from parsed JSON using a dotted path.
- `refreshToken(sdk)` (token.ts): sends the request via `sdk.requests.send`, parses the JSON, stores the token, logs errors to the plugin console.
- `getToken()` (token.ts): returns the current token.
- `shouldInject(host)` (token.ts): true if the host is in `targetHosts` and is not the auth host.
- `init(sdk)` (index.ts): refreshes once on load, starts the timer, registers the `refreshNow` API and the `onUpstream` hook.
- `onUpstream` callback (index.ts): parses the outgoing request, sets the header, returns the modified request.

## How it works: a basic example

Suppose your API issues a token like this:

```
POST https://auth.example.com/api/auth/login
{"username":"qa_user","password":"secret"}

-> {"accessToken":"abc123"}
```

You only fill in `config.ts`:

```ts
request: {
  url: "https://auth.example.com/api/auth/login",
  headers: { "Content-Type": "application/json" },
  body: { username: "qa_user", password: "secret" },
},
tokenPath: "accessToken",
targetHosts: ["api.example.com"],
```

Then it runs on its own:

1. On load and every `refreshMinutes`, `refreshToken()` sends the request from `request`.
2. The token is read from the response at `tokenPath` and stored in memory.
3. When you request `https://api.example.com/orders` through Caido, the `onUpstream` hook sees that the host is in `targetHosts` and adds `Authorization: Bearer abc123`.
4. Requests to other hosts are left untouched.

No code needs to be edited in this case.

## Advanced example: when config.ts is not enough

`config.ts` supports a JSON request body and a token in the JSON response body.
If your API differs, edit the functions in `token.ts` (and `index.ts` where noted).

Example API: form-encoded body, token in a response header, token needed only for paths under `/api/`:

```
POST https://auth.example.com/login
Content-Type: application/x-www-form-urlencoded

username=qa_user&password=secret

-> HTTP 204, header X-Auth-Token: abc123
```

Three changes are needed.

1. `buildRequest()`: send the body as form data.

```ts
spec.setHeader("Content-Type", "application/x-www-form-urlencoded");
spec.setBody(new URLSearchParams(config.request.body as Record<string, string>).toString());
```

2. `refreshToken()`: read the token from a response header instead of the JSON body.

```ts
const token = response.getHeader("X-Auth-Token")?.[0];
```

3. `shouldInject()`: also check the request path, and pass the path from `index.ts`.

```ts
export function shouldInject(host: string, path: string): boolean {
  const authHost = new URL(config.request.url).hostname;
  return host !== authHost && config.targetHosts.includes(host) && path.startsWith("/api/");
}
// index.ts
if (!shouldInject(spec.getHost().toLowerCase(), spec.getPath())) return undefined;
```

In `config.ts`, `url`, `headers`, `body` and `targetHosts` stay as they are.
`tokenPath` is not used in this scenario. `getHeader` returns a list of values, hence `[0]`.

## Known points to verify

- If requests go out over HTTP after `RequestSpec.parse`, add `spec.setTls(true)` and `spec.setPort(443)` in `index.ts`.
- If `setInterval` is unavailable in the backend runtime, refresh lazily in `onUpstream` by comparing `Date.now()` with the last refresh time.
- The `RequestSpec` helpers used (`getHost`, `setBody`, `setHeader`) were not verified against a live build; TypeScript will flag any mismatch.

## Docs

- https://developer.caido.io/plugins/guides/
- https://developer.caido.io/plugins/reference/sdks/backend/events
- https://developer.caido.io/plugins/reference/sdks/backend/requests
- https://developer.caido.io/plugins/reference/config

## License

MIT. See [LICENSE](LICENSE).
