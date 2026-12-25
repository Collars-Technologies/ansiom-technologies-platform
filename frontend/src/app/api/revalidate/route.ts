import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { rebuildPages } from "@/lib/rebuild";

const SECOND = "x-revalidate-second";
const digest = (text: string) => createHash("sha256").update(text).digest();

/** The API calls this after an edit in the admin panel. */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET;
  const given = request.headers.get("x-revalidate-secret") ?? "";
  if (!secret || !timingSafeEqual(digest(secret), digest(given))) {
    return Response.json({ error: "Wrong secret" }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const tag = body && typeof body === "object" && "tag" in body ? body.tag : null;
  if (typeof tag !== "string" || !/^[a-z-]{1,40}$/.test(tag)) {
    return Response.json({ error: "Wrong tag" }, { status: 400 });
  }
  // The next visitor gets the new page, not one more old copy.
  revalidateTag(tag, { expire: 0 });
  if (!request.headers.has(SECOND)) {
    // The API is awake right now. Later it may sleep, and a cleared page could then not be built.
    const { origin, href } = new URL(request.url);
    const headers = { "content-type": "application/json", "x-revalidate-secret": secret, [SECOND]: "1" };
    // Clearing takes effect when a request ends, so the second time needs a request of its own.
    const clear = (again: string) => fetch(href, { method: "POST", headers, body: JSON.stringify({ tag: again }) });
    after(() => rebuildPages(origin, tag, clear));
  }
  return Response.json({ refreshed: tag });
}
