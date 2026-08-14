// Lists published snapshots for the editor's shares modal (edit-gated).

import { isEditRequest } from "@/lib/auth";
import { listSnapshots } from "@/lib/store";

export async function GET(request: Request) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "";
  const snapshots = (await listSnapshots()).map((s) => ({
    slug: s.slug,
    title: s.title,
    publishedAt: s.publishedAt?.toISOString() ?? null,
    url: `https://${host}/${s.slug}`,
  }));
  return Response.json({ snapshots });
}
