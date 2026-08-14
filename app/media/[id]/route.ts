// Streams stored media with HTTP Range support so videos can seek.
// DELETE removes a file (called by the editor's remove button).

import { createReadStream, promises as fs } from "node:fs";
import { Readable } from "node:stream";
import { isEditRequest } from "@/lib/auth";
import { mediaFilePath, removeMediaFile } from "@/lib/store";
import { mimeOfName } from "@/lib/media";

function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  let start: number;
  let end: number;
  if (m[1] === "") {
    // suffix range: last N bytes
    const n = Number(m[2]);
    if (!Number.isFinite(n) || n === 0) return null;
    start = Math.max(size - n, 0);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (!Number.isFinite(start) || start >= size || end < start) return null;
  return { start, end };
}

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const file = mediaFilePath(id);
  if (!file) return new Response("not found", { status: 404 });

  let stat;
  try {
    stat = await fs.stat(file);
  } catch {
    return new Response("not found", { status: 404 });
  }

  const headers = new Headers({
    "content-type": mimeOfName(id),
    "accept-ranges": "bytes",
    "content-disposition": "inline",
    // ids are unique and files never change — cache forever
    "cache-control": "public, max-age=31536000, immutable",
  });

  const range = parseRange(request.headers.get("range"), stat.size);
  if (range) {
    headers.set("content-range", `bytes ${range.start}-${range.end}/${stat.size}`);
    headers.set("content-length", String(range.end - range.start + 1));
    if (request.method === "HEAD") {
      return new Response(null, { status: 206, headers });
    }
    const body = Readable.toWeb(
      createReadStream(file, { start: range.start, end: range.end }),
    ) as ReadableStream;
    return new Response(body, { status: 206, headers });
  }

  headers.set("content-length", String(stat.size));
  if (request.method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }
  const body = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(body, { status: 200, headers });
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
