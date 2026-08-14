// Secret edit route: /<code>. Anyone without the code gets a 404.

import { notFound } from "next/navigation";
import { connection } from "next/server";
import { secretMatches } from "@/lib/auth";
import { readDocument } from "@/lib/store";
import { EditorShell } from "@/components/editor-shell";

export const dynamic = "force-dynamic";

export default async function EditPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection(); // env vars must be read at request time
  const { code } = await params;
  if (!secretMatches(code)) notFound();

  const { content } = await readDocument();
  return <EditorShell initialContent={content} code={code} />;
}
