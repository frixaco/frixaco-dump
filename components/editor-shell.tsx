"use client";

// The editor page: TipTap with markdown input rules, inline media previews,
// edit/preview toggle, upload (button, paste, drop) and save.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import { DumpMedia } from "./dump-media-node";
import { Brand } from "./brand";
import { MarkdownPreview } from "./markdown-preview";
import { SharesModal } from "./shares-modal";
import { MAX_UPLOAD_BYTES, formatBytes } from "@/lib/media";

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

export function EditorShell({
  initialContent,
  code,
}: {
  initialContent: string;
  code: string;
}) {
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [uploading, setUploading] = useState<{ name: string }[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [published, setPublished] = useState<{ slug: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharesOpen, setSharesOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        underline: false,
        link: { openOnClick: false, autolink: true },
      }),
      Image,
      DumpMedia,
      Placeholder.configure({ placeholder: "start dumping…" }),
      Markdown,
    ],
    content: initialContent,
    onUpdate: () =>
      setSaveState((s) => (s === "saved" || s === "idle" ? "dirty" : s)),
    editorProps: {
      attributes: {
        class: "dump-editor dump-prose min-h-[60vh] pb-24 focus:outline-none",
      },
      handlePaste: (_view, event) => filesFrom(event.clipboardData?.files),
      handleDrop: (_view, event) => filesFrom(event.dataTransfer?.files),
    },
  });

  const previewMarkdown = (
    useEditorState({
      editor,
      selector: ({ editor }) =>
        editor
          ? (editor.storage as unknown as { markdown: { getMarkdown: () => string } }).markdown.getMarkdown()
          : initialContent,
    }) ?? initialContent
  );

  // Set the edit cookie once the page is open, so upload/save work.
  useEffect(() => {
    fetch("/api/auth", { method: "POST", body: code }).catch(() => {});
  }, [code]);

  async function uploadAll(files: File[]) {
    for (const file of files) {
      if (!editor) return;
      if (file.size > MAX_UPLOAD_BYTES) {
        setNotice(`“${file.name}” is over 500 MB`);
        continue;
      }
      const entry = { name: file.name };
      setUploading((u) => [...u, entry]);
      try {
        const res = await fetch(
          `/api/upload?name=${encodeURIComponent(file.name)}`,
          { method: "POST", body: file },
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "upload failed");
        editor
          .chain()
          .focus()
          .insertContent({
            type: "dumpMedia",
            attrs: {
              id: data.id,
              src: data.url,
              name: data.name,
              kind: data.kind,
              size: data.size,
            },
          })
          .run();
        setSaveState("dirty");
      } catch (err) {
        setNotice(`upload failed: ${(err as Error).message}`);
      } finally {
        setUploading((u) => u.filter((x) => x !== entry));
      }
    }
  }

  /** Shared by paste and drop; returns true when files were consumed. */
  function filesFrom(list: FileList | null | undefined): boolean {
    if (!list || list.length === 0) return false;
    void uploadAll(Array.from(list));
    return true;
  }

  async function doSave() {
    if (!editor) return;
    setSaveState("saving");
    try {
      const res = await fetch("/api/document", {
        method: "POST",
        body: previewMarkdown,
        headers: { "content-type": "text/plain" },
      });
      if (!res.ok) throw new Error(`save failed (${res.status})`);
      setSavedAt(new Date());
      setSaveState("saved");
    } catch (err) {
      setNotice((err as Error).message);
      setSaveState("error");
    }
  }

  /** Snapshot the current editor state as a share at /<slug>. */
  async function doPublish() {
    if (!editor) return;
    setPublished(null);
    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        body: previewMarkdown,
        headers: { "content-type": "text/plain" },
      });
      if (!res.ok) throw new Error(`publish failed (${res.status})`);
      setPublished(await res.json());
      setCopied(false);
    } catch (err) {
      setNotice((err as Error).message);
    }
  }

  /** Load a published snapshot into the editor (the server doc was replaced). */
  function loadIntoEditor(markdown: string) {
    editor?.commands.setContent(markdown, { emitUpdate: false });
    setSavedAt(new Date());
    setSaveState("saved");
  }

  // cmd/ctrl+s — keydown bubbles to the root even when a button has focus.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void doSave();
    }
  };

  // Warn before closing with unsaved changes.
  useEffect(() => {
    if (saveState !== "dirty") return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [saveState]);

  const btn =
    "cursor-pointer px-3 py-1.5 text-xs uppercase tracking-wider transition-colors";

  return (
    <div className="flex min-h-dvh flex-col" onKeyDown={onKeyDown}>
      <header className="flex flex-wrap items-center gap-3 border-b-2 border-ink px-4 py-3 md:px-8">
        <Link href="/">
          <Brand />
        </Link>

        <span className="flex-1" />

        <div className="flex border border-ink">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={`${btn} border-r border-ink ${mode === "edit" ? "bg-ink text-paper" : "hover:bg-fog"}`}
          >
            edit
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`${btn} ${mode === "preview" ? "bg-ink text-paper" : "hover:bg-fog"}`}
          >
            preview
          </button>
        </div>

        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className={`${btn} border border-ink hover:bg-fog`}
        >
          upload
        </button>

        <button
          type="button"
          onClick={() => void doPublish()}
          className={`${btn} border border-ink hover:bg-fog`}
        >
          publish
        </button>

        <button
          type="button"
          onClick={() => void doSave()}
          disabled={saveState === "saving"}
          className={`${btn} border border-ink bg-accent font-bold disabled:opacity-50`}
        >
          save
        </button>

        <button
          type="button"
          onClick={() => setSharesOpen(true)}
          className={`${btn} border border-ink hover:bg-fog`}
        >
          shares
        </button>

        <span className="min-w-28 text-right text-xs text-neutral-500 tabular-nums">
          {saveState === "saving"
            ? "saving…"
            : saveState === "error"
              ? "save failed"
              : saveState === "dirty"
                ? "● unsaved"
                : savedAt
                  ? `saved ${savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : ""}
        </span>
      </header>

      {notice && (
        <div className="border-b border-ink bg-accent px-4 py-1.5 text-xs md:px-8">
          {notice}
          <button
            type="button"
            className="float-right cursor-pointer font-bold"
            onClick={() => setNotice(null)}
            aria-label="dismiss"
          >
            ×
          </button>
        </div>
      )}

      {published && (
        <div className="border-b border-ink bg-accent px-4 py-1.5 text-xs md:px-8">
          published{" "}
          <a
            href={published.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {published.url}
          </a>{" "}
          <button
            type="button"
            className="cursor-pointer font-bold"
            onClick={() => {
              void navigator.clipboard.writeText(published.url);
              setCopied(true);
            }}
          >
            {copied ? "copied" : "copy"}
          </button>
          <button
            type="button"
            className="float-right cursor-pointer font-bold"
            onClick={() => setPublished(null)}
            aria-label="dismiss"
          >
            ×
          </button>
        </div>
      )}

      <main className="flex-1 px-4 py-6 md:px-8">
        <div className="mx-auto max-w-3xl">
          {uploading.length > 0 && (
            <p className="mb-3 truncate text-xs text-neutral-500">
              uploading: {uploading.map((u) => u.name).join(", ")}…
            </p>
          )}
          {mode === "edit" ? (
            <>
              <EditorContent editor={editor} className="w-full" />
              <input
                ref={fileInput}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) void uploadAll(Array.from(e.target.files));
                  e.target.value = "";
                }}
              />
            </>
          ) : (
            <MarkdownPreview markdown={previewMarkdown} />
          )}
        </div>
      </main>

      <footer className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-neutral-500 md:px-8">
        <span>dump.frixaco.com</span>
        <span>{formatBytes(previewMarkdown.length)}</span>
      </footer>

      {sharesOpen && (
        <SharesModal
          onClose={() => setSharesOpen(false)}
          onLoad={loadIntoEditor}
        />
      )}
    </div>
  );
}
