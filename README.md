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
| `/api/upload`  | Streaming file upload, 500 MB cap, cookie-gated               |
| `/api/document`| Save the markdown document (atomic write + media GC)          |
| `/media/<id>`  | Stored media with HTTP Range support                          |

## Env vars

- `EDIT_SECRET` — the path code for the edit route (required)
- `DATA_DIR` — storage root, defaults to `./data`; set to `/data` on Railway

## Editing flow

1. Open `/<code>`. The page posts the code to `/api/auth`, which sets an
   httpOnly `edit_key` cookie (30 days).
2. Upload via button, paste, or drag-drop. Media shows inline in edit mode.
3. Save (button or `cmd+s`). On save, media files no longer referenced in
   the document are deleted from disk.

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
