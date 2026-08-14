// POST loads a snapshot into the live document (wiping the current one).
// DELETE unpublishes and removes the snapshot. Both edit-gated.

import { isEditRequest } from "@/lib/auth";
import { deleteSnapshot, loadSnapshot } from "@/lib/store";

export async function POST(
  _request: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }
  const { slug } = await ctx.params;
  const content = await loadSnapshot(slug);
  if (content === null) return new Response("not found", { status: 404 });
  return Response.json({ content });
}

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }
  const { slug } = await ctx.params;
  await deleteSnapshot(decodeURIComponent(slug));
  return new Response(null, { status: 204 });
}
