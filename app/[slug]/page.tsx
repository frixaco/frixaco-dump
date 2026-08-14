// One dynamic route, two roles: /<edit secret> opens the editor, /<snapshot
// slug> shows a published share of the document. Everything else is a 404.

import { notFound } from "next/navigation";
import { connection } from "next/server";
import { secretMatches } from "@/lib/auth";
import { readDocument, readSnapshot } from "@/lib/store";
import { EditorShell } from "@/components/editor-shell";
import { MarkdownPreview } from "@/components/markdown-preview";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection(); // env vars must be read at request time
  const { slug } = await params;

  if (secretMatches(slug)) {
    const { content } = await readDocument();
    return <EditorShell initialContent={content} code={slug} />;
  }

  const snapshot = await readSnapshot(slug);
  if (!snapshot) notFound();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-end px-4 py-3 md:px-8">
        <span className="text-xs text-neutral-500">
          {snapshot.publishedAt
            ? `published ${snapshot.publishedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${snapshot.publishedAt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`
            : "published"}
        </span>
      </header>

      <main className="flex-1 px-4 py-6 md:px-8">
        <article className="mx-auto max-w-3xl">
          <MarkdownPreview markdown={snapshot.content} />
        </article>
      </main>

      <footer className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-neutral-500 md:px-8">
        <span>dump.frixaco.com</span>
        <span>snapshot</span>
      </footer>
    </div>
  );
}
