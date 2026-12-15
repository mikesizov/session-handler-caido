import type { SDK } from "caido:plugin";
import { RequestSpec } from "caido:utils";
import { config } from "./config";

let currentToken: string | undefined;

/** Returns the latest token, or undefined before the first success. */
export const getToken = (): string | undefined => currentToken;

/** Builds the POST request from config.request. */
function buildRequest(): RequestSpec {
  const spec = new RequestSpec(config.request.url);
  spec.setMethod("POST");
  for (const [k, v] of Object.entries(config.request.headers)) spec.setHeader(k, v);
  spec.setBody(JSON.stringify(config.request.body));
  return spec;
}

/** Walks a dotted path ("data.token") through parsed JSON. */
function readPath(obj: unknown, path: string): string | undefined {
  let cur: any = obj;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = cur[key];
  }
  return typeof cur === "string" ? cur : undefined;
}

/** Sends the token request, parses the response, stores the token. */
export async function refreshToken(sdk: SDK): Promise<void> {
  try {
    const { response } = await sdk.requests.send(buildRequest());
    const text = response.getBody()?.toText() ?? "";
    const token = readPath(JSON.parse(text), config.tokenPath);
    if (!token) {
      sdk.console.error(`No token at "${config.tokenPath}" (HTTP ${response.getCode()})`);
      return;
    }
    currentToken = token;
    sdk.console.log(`Token refreshed (${token.slice(0, 8)}...)`);
  } catch (e) {
    sdk.console.error(`Token refresh error: ${e}`);
  }
}

/** True if a request to this host should receive the token. */
export function shouldInject(host: string): boolean {
  const authHost = new URL(config.request.url).hostname;
  return host !== authHost && config.targetHosts.includes(host);
}
