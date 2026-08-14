// Client calls this once when the edit page mounts: it verifies the path
// code and sets the httpOnly edit cookie that gates the write APIs.

import { cookies } from "next/headers";
import { secretMatches } from "@/lib/auth";

export async function POST(request: Request) {
  const code = await request.text();
  if (!secretMatches(code)) {
    return new Response("unauthorized", { status: 401 });
  }
  const store = await cookies();
  store.set("edit_key", code, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return Response.json({ ok: true });
}
