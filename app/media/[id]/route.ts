// Serves and deletes live media. GET is public (immutable urls), DELETE is
// gated by the edit cookie and called by the editor's remove button.

import { isEditRequest } from "@/lib/auth";
import { mediaFilePath, removeMediaFile } from "@/lib/store";
import { serveMediaFile } from "@/lib/serve";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const file = mediaFilePath(id);
  if (!file) return new Response("not found", { status: 404 });
  return serveMediaFile(file, request);
}

export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }
  const { id } = await ctx.params;
  await removeMediaFile(decodeURIComponent(id));
  return new Response(null, { status: 204 });
}
