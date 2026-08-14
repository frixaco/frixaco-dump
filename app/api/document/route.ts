// Save the document (markdown body). Atomic write + media garbage
// collection happen in lib/store.

import { isEditRequest } from "@/lib/auth";
import { writeDocument } from "@/lib/store";

const MAX_DOC_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if (!(await isEditRequest())) {
    return new Response("unauthorized", { status: 401 });
  }
  const body = await request.text();
  if (body.length > MAX_DOC_BYTES) {
    return new Response("document too large", { status: 413 });
  }
  try {
    await writeDocument(body);
  } catch (err) {
    console.error("save failed:", err);
    return new Response("write failed", { status: 500 });
  }
  return Response.json({ ok: true, savedAt: new Date().toISOString() });
}
