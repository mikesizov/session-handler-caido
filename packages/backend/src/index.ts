import type { DefineAPI, SDK } from "caido:plugin";
import { RequestSpec } from "caido:utils";
import { config } from "./config";
import { getToken, refreshToken, shouldInject } from "./token";

export type API = DefineAPI<{ refreshNow: () => Promise<void> }>;

export function init(sdk: SDK<API>) {
  void refreshToken(sdk);
  setInterval(() => void refreshToken(sdk), config.refreshMinutes * 60 * 1000);

  sdk.api.register("refreshNow", () => refreshToken(sdk));

  sdk.events.onUpstream((_sdk, raw) => {
    const token = getToken();
    if (!token) return undefined;

    const spec = RequestSpec.parse(new TextDecoder().decode(raw.getRaw()));
    if (!shouldInject(spec.getHost().toLowerCase())) return undefined;

    spec.setHeader(config.headerName, `${config.headerPrefix}${token}`);
    return spec;
  });
}
