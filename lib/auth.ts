// Server-only: the secret path code gates editing.
// Visiting `/<code>` opens the editor; the client then calls POST /api/auth,
// which sets the httpOnly `edit_key` cookie that the write APIs check.

import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export function editSecret(): string | undefined {
  return process.env.EDIT_SECRET || undefined;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function secretMatches(code: string): boolean {
  const secret = editSecret();
  if (!secret) return false;
  return safeEqual(code, secret);
}

export async function isEditRequest(): Promise<boolean> {
  const secret = editSecret();
  if (!secret) return false;
  const store = await cookies();
  return secretMatches(store.get("edit_key")?.value ?? "");
}
