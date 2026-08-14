<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# dump

Single-document markdown dump: public preview, secret edit route, inline media,
and shareable snapshots. Deployed on Railway at `dump.frixaco.com`.

## Architecture

- **Markdown is the source of truth.** `document.md` on disk (`DATA_DIR`,
  `/data` in prod). The editor holds TipTap state in memory and serializes via
  `tiptap-markdown` on save/preview; the public page renders the raw markdown
  with `react-markdown`. Never add a second source of truth.
- **Media**: `media/<uuid>.<ext>` under `DATA_DIR`. Uploads stream raw bytes
  (no multipart), 500 MB cap. Served with HTTP Range.
- **Snapshots**: `snapshots/<slug>.md` + hard links of referenced media in
  `snapshots/<slug>/media/`. Hard links = zero extra disk and immunity to
  later deletes/GC. Live and snapshot media are the same inode.

### File map

- `lib/store.ts` — all filesystem I/O (doc read/write, media, snapshots, GC).
- `lib/media.ts` — pure helpers (kind-by-extension, mime, `isMediaUrl`,
  `formatBytes`); must stay free of Node-only imports (client components use it).
- `lib/serve.ts` — server-only Range/HEAD streaming, shared by both media routes.
- `lib/auth.ts` — secret compare + `isEditRequest()` cookie gate.
- `app/[slug]/page.tsx` — one dynamic route, three outcomes: secret → editor,
  snapshot → share page, else 404.
- `components/editor-shell.tsx` — the editor page (edit/preview, upload, save,
  publish, shares modal).
- `components/markdown-preview.tsx` — shared by public page, snapshot page, and
  editor's preview toggle; must stay free of server-only imports.
- `components/dump-media-node.tsx` — TipTap custom node + node view (inline
  preview in edit mode, `×` remove, download).

## Conventions

- **Flat UI**: no border radius; colors via Tailwind `@theme` tokens in
  `globals.css` (`--color-ink/paper/fog/line/accent`); Geist Mono everywhere.
  Padding over margin for layout spacing.
- **Media typing by extension**: `mediaKindOfName`/`mediaKindOfUrl` decide
  image/video/audio/file from the filename, so markdown stays standard and
  preview/editor parse identically. Use `isMediaUrl` (not `startsWith("/media/")`)
  to detect media URLs — snapshots rewrite to `/snapshots/<slug>/media/`.
- **Markdown round-trip**: the custom node bridges via
  `addStorage().markdown.serialize` + `parse.updateDOM` (span[data-dump-media]).
- **One logical change per commit**, behavior-preserving refactors only.

## Gotchas (verified this session)

- Next 16: `params`/`cookies` are async; you **cannot** set cookies in a Server
  Component — hence the client posts to `/api/auth`.
- Upload JSON returns `id` (uuid, no extension) and `url` (`/media/<uuid>.<ext>`).
  Always use `url` for links/fetches; `id` alone 404s.
- `MEDIA_ID_RE = /^[0-9a-f-]{36}\.[a-z0-9]{1,8}$/` — validate before any path join.
- `tiptap-markdown` overrides `setContent` to accept markdown; pass
  `{ emitUpdate: false }` to avoid a spurious dirty state when loading a snapshot.
- GC (`removeUnreferencedMedia`) runs **only on save**. Uploaded-but-never-saved
  files are orphaned until the next save.
- StarterKit v3 already bundles Link + Underline — do not add `@tiptap/extension-link`.
- `lib/media.ts` is imported by client components; keep Node imports out of it
  (they live in `lib/serve.ts` / `lib/store.ts`).

## Verification

- `npm run build`, `npm run lint` (3 known `<img>` warnings are deliberate —
  `next/image` optimization is a liability for 500 MB volume files).
- Curl flow: auth → upload → save → media GET/Range/HEAD → DELETE → GC
  (keep + drop directions) → publish → list/load/unpublish.
- Headless-Chrome CDP tests exercised: editor mount/typing, cmd+s with a focused
  button, upload via the real file input, preview toggle, publish bar, shares
  modal load/unpublish. (Scripts were one-off; rebuild if re-verifying.)
- Snapshot slug: `[a-z0-9-]{1,80}`, hash is hex (base64url can produce `-`).
