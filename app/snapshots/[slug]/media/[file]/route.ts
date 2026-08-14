// Serves media hard-linked into a published snapshot. Public, like the
// snapshot page itself.

import { snapshotMediaFilePath } from "@/lib/store";
import { serveMediaFile } from "@/lib/serve";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ slug: string; file: string }> },
) {
  const { slug, file } = await ctx.params;
  const path = snapshotMediaFilePath(slug, file);
  if (!path) return new Response("not found", { status: 404 });
  return serveMediaFile(path, request);
}
