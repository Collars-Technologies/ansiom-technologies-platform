import { getRequestExecutionContext } from "vinext/shims/request-context";
import { PageStore, type Bucket } from "./store";

/** The website's bucket at Cloudflare. */
export default function createPageStore({ env }: { env?: Record<string, unknown> } = {}): PageStore {
  const bucket = env?.CACHE_BODIES as Bucket | undefined;
  if (!bucket) throw new Error("The bucket CACHE_BODIES is missing");
  return new PageStore(bucket, getRequestExecutionContext);
}
