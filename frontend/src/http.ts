import { HTTPService } from "../bindings/riaplay";

/** fetch 互換の最小の応答。WebView の CORS 制約を避けるため、Go 側(HTTPService)が代行する */
export interface HttpResponse {
  ok: boolean;
  status: number;
  /** リダイレクト後の最終 URL */
  url: string;
  text(): Promise<string>;
  json(): Promise<any>;
}

export async function fetch(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<HttpResponse> {
  const r = await HTTPService.Fetch({ method: init.method ?? "GET", url, headers: init.headers ?? null, body: init.body ?? "" });
  return {
    ok: r.status >= 200 && r.status < 300,
    status: r.status,
    url: r.url,
    text: async () => r.body,
    json: async () => JSON.parse(r.body),
  };
}
