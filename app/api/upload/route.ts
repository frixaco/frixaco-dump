// Streams the raw request body to disk — no multipart, so 500 MB uploads
// stay memory-light. The client sends the file bytes directly with the
// original name in the `name` query param.

import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createWriteStream, promises as fs } from "node:fs";
import path from "node:path";
import { isEditRequest } from "@/lib/auth";
import { MEDIA_DIR } from "@/lib/store";
import { MAX_UPLOAD_BYTES, mediaKindOfName, sanitizeFileName } from "@/lib/media";

class LimitExceeded extends Error {}

export async function POST(request: Request) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }

  const name = sanitizeFileName(
    new URL(request.url).searchParams.get("name") ?? "file",
  );
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_UPLOAD_BYTES) {
    return new Response("file exceeds 500 MB", { status: 413 });
  }
  if (!request.body) {
    return new Response("empty body", { status: 400 });
  }

  const id = crypto.randomUUID();
  const ext = path.extname(name).toLowerCase();
  const fileName = `${id}${ext}`;
  const target = path.join(MEDIA_DIR, fileName);
  await fs.mkdir(MEDIA_DIR, { recursive: true });

  let received = 0;
  const limiter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      received += chunk.length;
      if (received > MAX_UPLOAD_BYTES) {
        cb(new LimitExceeded());
        return;
      }
      cb(null, chunk);
    },
  });

  try {
    await pipeline(
      Readable.fromWeb(request.body as never),
      limiter,
      createWriteStream(target, { flags: "wx" }),
    );
  } catch (err) {
    await fs.rm(target, { force: true });
    if (err instanceof LimitExceeded) {
      return new Response("file exceeds 500 MB", { status: 413 });
    }
    console.error("upload failed:", err);
    return new Response("upload failed", { status: 500 });
  }

  return Response.json({
    id,
    url: `/media/${fileName}`,
    name,
    kind: mediaKindOfName(name),
    size: received,
  });
}
