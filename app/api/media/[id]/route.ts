// Delete one media file (called by the editor's remove button).

import { isEditRequest } from "@/lib/auth";
import { removeMediaFile } from "@/lib/store";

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
