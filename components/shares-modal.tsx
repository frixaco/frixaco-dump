"use client";

// Flat modal listing published snapshots with two actions per row:
// load into the document (wipes it) and unpublish/delete. Icons only;
// a spinner replaces them while an action runs.

import { useEffect, useState } from "react";

type Snapshot = {
  slug: string;
  title: string;
  publishedAt: string | null;
  url: string;
};

export function SharesModal({
  onClose,
  onLoad,
}: {
  onClose: () => void;
  onLoad: (markdown: string) => void;
}) {
  const [snapshots, setSnapshots] = useState<Snapshot[] | null>(null);
  const [busy, setBusy] = useState<{ slug: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/snapshots")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`list failed (${r.status})`))))
      .then((d) => setSnapshots(d.snapshots))
      .catch((e) => setError((e as Error).message));
  }, []);

  async function load(s: Snapshot) {
    if (!window.confirm(`Replace the current document with “${s.title}”?`)) return;
    setBusy({ slug: s.slug });
    try {
      const res = await fetch(`/api/snapshots/${s.slug}`, { method: "POST" });
      if (!res.ok) throw new Error(`load failed (${res.status})`);
      const { content } = await res.json();
      onLoad(content);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  async function remove(s: Snapshot) {
    if (!window.confirm(`Unpublish and delete “${s.title}”?`)) return;
    setBusy({ slug: s.slug });
    try {
      const res = await fetch(`/api/snapshots/${s.slug}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`delete failed (${res.status})`);
      setSnapshots((list) => list?.filter((x) => x.slug !== s.slug) ?? null);
      setBusy(null);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  const th = "px-4 py-2 font-normal text-neutral-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="relative flex max-h-[80vh] w-full max-w-2xl flex-col border border-ink bg-paper">
        <header className="flex items-center justify-between border-b border-ink px-4 py-2">
          <span className="text-xs uppercase tracking-wider">published</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer px-1 text-xs font-bold"
            aria-label="close"
          >
            ×
          </button>
        </header>

        <div className="overflow-auto">
          {snapshots === null && !error && (
            <p className="p-4 text-xs text-neutral-500">loading…</p>
          )}
          {error && <p className="p-4 text-xs text-neutral-500">{error}</p>}
          {snapshots && snapshots.length === 0 && (
            <p className="p-4 text-xs text-neutral-500">no published snapshots yet</p>
          )}
          {snapshots && snapshots.length > 0 && (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th className={th}>title</th>
                  <th className={th}>url</th>
                  <th className={th}>published</th>
                  <th className={th}>actions</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s) => (
                  <tr key={s.slug} className="border-b border-line align-top">
                    <td className="px-4 py-2 font-medium">{s.title}</td>
                    <td className="px-4 py-2">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all underline hover:bg-accent"
                      >
                        {s.url.replace(/^https?:\/\//, "")}
                      </a>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-neutral-500">
                      {s.publishedAt
                        ? new Date(s.publishedAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                    </td>
                    <td className="px-4 py-2">
                      {busy?.slug === s.slug ? (
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            title="load into document"
                            aria-label="load into document"
                            onClick={() => void load(s)}
                            className="cursor-pointer p-1 hover:bg-accent"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="h-4 w-4"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="square"
                              strokeLinejoin="miter"
                            >
                              <path d="M12 4v11" />
                              <path d="m8 11 4 4 4-4" />
                              <path d="M5 20h14" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            title="unpublish"
                            aria-label="unpublish"
                            onClick={() => void remove(s)}
                            className="cursor-pointer p-1 hover:bg-accent"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="h-4 w-4"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="square"
                              strokeLinejoin="miter"
                            >
                              <path d="M4 7h16" />
                              <path d="M9 7V4h6v3" />
                              <path d="m6 7 1 13h10l1-13" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
