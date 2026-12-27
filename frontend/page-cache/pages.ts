import { DefaultCdnCacheAdapter } from "vinext/shims/cdn-cache";

/** Pages come from the page store. Nobody on the way to the visitor may keep a copy of his own. */
class Pages extends DefaultCdnCacheAdapter {
  buildResponseHeaders(input: Parameters<DefaultCdnCacheAdapter["buildResponseHeaders"]>[0]) {
    const headers = super.buildResponseHeaders(input);
    const own = input.pendingDynamicCheck ? undefined : input.browserCacheControl;
    const shared = /s-maxage/.test(headers["Cache-Control"] ?? "");
    return shared && !own ? { ...headers, "Cache-Control": "private, max-age=0, must-revalidate" } : headers;
  }
}

export default function createPages(): Pages {
  return new Pages(process.env.__VINEXT_RSC_BUILD_IDENTITY || process.env.__VINEXT_BUILD_ID);
}
