# dump.frixaco.com

Personal single-document dump: view anywhere, edit via a secret route.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, Tailwind v4
- TipTap 3 editor with `tiptap-markdown` for markdown in/out
- `react-markdown` + GFM for the public preview
- Single markdown file + media folder on disk (Railway volume at `/data`)

## Routes

| Route          | Purpose                                                       |
| -------------- | ------------------------------------------------------------- |
| `/`            | Public preview of the single document                         |
| `/<code>`      | Editor (edit/preview toggle, save) — 404 unless code matches  |
| `/<slug>`      | Published snapshot: `<doc-title>-<date>-<hash>`               |
| `/api/upload`  | Streaming file upload, 500 MB cap, cookie-gated               |
| `/api/document`| Save the markdown document (atomic write + media GC)          |
| `/api/publish` | Snapshot the current markdown as a public share               |
| `/api/snapshots` | List published snapshots (edit-gated)                     |
| `/api/snapshots/<slug>` | POST loads into the doc, DELETE unpublishes (edit-gated) |
| `/media/<id>`  | Stored media: GET with HTTP Range, cookie-gated DELETE        |
| `/snapshots/<slug>/media/<id>` | Snapshot media: GET with HTTP Range                 |

## Env vars

- `EDIT_SECRET` — the path code for the edit route (required)
- `DATA_DIR` — storage root, defaults to `./data`; set to `/data` on Railway

## Editing flow

1. Open `/<code>`. The page posts the code to `/api/auth`, which sets an
   httpOnly `edit_key` cookie (30 days).
2. Upload via button, paste, or drag-drop. Media shows inline in edit mode.
3. Save (button or `cmd+s`). On save, media files no longer referenced in
   the document are deleted from disk.
4. Publish snapshots the current editor state (even unsaved) as a share at
   `/<doc-title>-<date>-<hash>` — e.g. `dump.frixaco.com/video-notes-2026-08-14-x3k2`.
   A bar shows the link with a copy button.

## Snapshots

- Each publish writes `snapshots/<slug>.md` and hard-links the media it
  references into `snapshots/<slug>/media/`. Hard links cost no extra disk,
  and a snapshot keeps working when the live document later deletes or GCs
  those files (the snapshot link keeps the file alive).
- Snapshots are immutable. To remove one, delete its `.md` and `media/` dir
  from `data/snapshots/` (Railway: `railway ssh` → `/data/snapshots`).
- The editor's **shares** button lists all snapshots in a flat modal. Each row
  has two icon actions: **load into document** (replaces the current document,
  wiping it — snapshot media is hard-linked back in, old media is GC'd) and
  **unpublish** (deletes the snapshot). Both ask for confirmation first.

## Storage notes

- Media is stored as `<uuid>.<ext>`; the original name lives only in the
  markdown.
- Removing a media node via its `×` button deletes the file immediately.
  Keyboard-deleted nodes are cleaned up on the next save.
- 500 MB is enforced both client-side and server-side (streamed byte count).

## Local dev

```bash
npm install
# EDIT_SECRET=devcode in .env.local, data/ holds the doc
npm run dev
```

Open http://localhost:3000 (preview) and http://localhost:3000/devcode (edit).

## Deploy (Railway)

Linked to the `main` project, service `dump`, volume mounted at `/data`.
Redeploy with `railway up -s dump`.
