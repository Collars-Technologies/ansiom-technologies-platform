import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

const TAG = /^[a-z0-9-]{1,130}$/;
const MAX_TAGS = 500;
const digest = (text: string) => createHash("sha256").update(text).digest();

/** The API calls this after an edit in the admin panel. It also draws the pages again. */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET;
  const given = request.headers.get("x-revalidate-secret") ?? "";
  if (!secret || !timingSafeEqual(digest(secret), digest(given))) {
    return Response.json({ error: "Wrong secret" }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const tags = body && typeof body === "object" && "tags" in body ? body.tags : null;
  const valid = Array.isArray(tags) && tags.length > 0 && tags.length <= MAX_TAGS && tags.every((tag) => typeof tag === "string" && TAG.test(tag));
  if (!valid) return Response.json({ error: "Wrong tags" }, { status: 400 });
  // The next visitor gets the new page, not one more old copy.
  for (const tag of tags as string[]) revalidateTag(tag, { expire: 0 });
  return Response.json({ refreshed: tags });
}
