// Publishes the editor's current markdown as an immutable share at /<slug>.
// Body is the raw markdown (same payload as save). Returns the absolute url.

import { isEditRequest } from "@/lib/auth";
import { publishSnapshot } from "@/lib/store";

export async function POST(request: Request) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }
  const markdown = await request.text();
  if (!markdown.trim()) {
    return new Response("document is empty", { status: 400 });
  }
  const slug = await publishSnapshot(markdown);
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "";
  return Response.json({ slug, url: `https://${host}/${slug}` });
}
