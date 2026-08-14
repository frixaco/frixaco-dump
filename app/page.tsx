// Public route: always shows the preview of the single document.

import { readDocument } from "@/lib/store";
import { MarkdownPreview } from "@/components/markdown-preview";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { content, updatedAt } = await readDocument();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between border-b-2 border-ink px-4 py-3 md:px-8">
        <div className="flex items-center gap-2">
          <span className="block size-3 border border-ink bg-accent" />
          <span className="font-bold tracking-widest">DUMP</span>
        </div>
        <span className="text-xs text-neutral-500">
          {updatedAt
            ? `updated ${updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${updatedAt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`
            : "empty"}
        </span>
      </header>

      <main className="flex-1 px-4 py-6 md:px-8">
        <article className="mx-auto max-w-3xl">
          <MarkdownPreview markdown={content} />
        </article>
      </main>

      <footer className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-neutral-500 md:px-8">
        <span>dump.frixaco.com</span>
        <span>{content.length.toLocaleString()} chars</span>
      </footer>
    </div>
  );
}
