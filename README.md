# dump

A personal single-document dump: one markdown file with a public preview, a
secret edit route, inline media (image/video/audio previews, files as cards),
and shareable point-in-time snapshots. Runs at [dump.frixaco.com](https://dump.frixaco.com).

## Features

- **Single document** — the home route always shows its preview.
- **Editor** — TipTap with markdown input rules, edit/preview toggle, save
  (button or `cmd+s`), upload via button, paste, or drag-drop (500 MB).
- **Inline media** — images, video, and audio preview inline; anything else
  renders as a download card. Every kind has a download button.
- **Publish** — snapshot the current editor state (even unsaved) to a share at
  `/<title>-<date>-<hash>`, e.g. `dump.frixaco.com/video-notes-2026-08-14-x3k2`.
- **Shares** — a flat modal lists published snapshots with load-back and
  unpublish actions.
- **Flat UI** — square corners, no border radius; Geist Mono throughout.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, Tailwind v4
- TipTap 3 + `tiptap-markdown` for markdown in/out
- `react-markdown` + GFM for the public preview
- Plain disk storage: one markdown file + a media folder (Railway volume at `/data`)

## How it works

### Storage

`document.md` and `media/<uuid>.<ext>` live under `DATA_DIR` (defaults to
`./data`, set to `/data` on Railway). Markdown is the source of truth: the
editor serializes to markdown on save/preview, and the public page renders the
raw markdown — preview and edit can never drift apart.

### Media

- Uploads stream the raw request body straight to disk (no multipart), so
  500 MB stays memory-light. The cap is enforced by `Content-Length` and a
  streaming byte counter.
- Files are served with HTTP `Range` (video seeking), `HEAD`, and immutable
  cache headers.
- GC runs on save: files no longer referenced by the document are deleted. The
  `×` button on a node deletes its file immediately.

### Snapshots

- Publish writes `snapshots/<slug>.md` and **hard-links** the media it
  references into `snapshots/<slug>/media/` — zero extra disk, and the share
  keeps working when the live document later deletes or GCs those files (the
  snapshot's link keeps the bytes alive).
- Load copies a snapshot back into the live document (hard-links its media back
  in, GCs the old doc's now-unreferenced files). Unpublish deletes it.

### Auth

`/<code>` renders the editor only when the code matches (timing-safe compare);
otherwise it falls through to snapshot lookup and then a 404. The editor posts
the code to `/api/auth`, which sets a 30-day httpOnly `edit_key` cookie that
gates every write API.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public preview of the document |
| `/<code>` | Editor — 404 unless the code matches |
| `/<slug>` | Published snapshot |
| `/api/upload` | Streaming upload, 500 MB cap, cookie-gated |
| `/api/document` | Save markdown (atomic write + media GC), cookie-gated |
| `/api/publish` | Snapshot current markdown, cookie-gated |
| `/api/snapshots` | List snapshots, cookie-gated |
| `/api/snapshots/<slug>` | `POST` load into doc, `DELETE` unpublish, cookie-gated |
| `/media/<id>` | Live media: `GET` with Range, cookie-gated `DELETE` |
| `/snapshots/<slug>/media/<id>` | Snapshot media: `GET` with Range |

## Env vars

- `EDIT_SECRET` — the path code for the edit route (required)
- `DATA_DIR` — storage root, defaults to `./data`

## Local dev

```bash
npm install
echo "EDIT_SECRET=your-code" > .env.local
npm run dev
```

Open `http://localhost:3000` (preview) and `http://localhost:3000/your-code`
(edit). `data/` and `.env*` are gitignored.

## Deploy (Railway)

Service `dump` in the `main` project, volume mounted at `/data`, env vars
`EDIT_SECRET` and `DATA_DIR=/data`. Redeploy with `railway up -s dump`.

## Storage caveats

- Media is stored as `<uuid>.<ext>`; the original name lives only in the
  markdown (and is used as the download filename).
- Uploaded-but-never-saved files are not GC'd (GC only runs on save). They are
  the one source of orphaned media; a snapshot hard-linking them keeps the
  bytes shared rather than orphaned.
- A 5 GB volume at 500 MB per file is roughly 10 max-size uploads. Snapshots
  cost ~0 extra (hard links).
