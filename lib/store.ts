// Server-only filesystem storage for the single document and its media.
// On Railway this lives on a volume mounted at /data (DATA_DIR=/data).

import { promises as fs } from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DOC_PATH = path.join(DATA_DIR, "document.md");
export const MEDIA_DIR = path.join(DATA_DIR, "media");

/** Media files are stored as `<uuid>.<ext>`; never trust raw input as a path. */
const MEDIA_ID_SRC = "[0-9a-f-]{36}\\.[a-z0-9]{1,8}";
const MEDIA_ID_RE = new RegExp(`^${MEDIA_ID_SRC}$`);
const MEDIA_REF_RE = new RegExp(`/media/(${MEDIA_ID_SRC})`, "g");

const WELCOME = `# dump

A single document. Anything goes — text, screenshots, videos, zips.

## edit

Open \`/<code>\` to edit. Drop files anywhere — they upload and show inline.

## how it works

- **edit mode** is a full markdown editor: type \`# heading\`, \`- list\`, \`> quote\`, \`\`\` code \`\`\` — it converts as you type
- **preview mode** renders the markdown, images, videos and audio inline
- paste screenshots, drag files (up to 500 MB) — they land at the cursor
- save with the button or \`cmd+s\`; files removed from the document are deleted from storage
`;

export type DocumentData = {
  content: string;
  /** mtime of the document file, or null when the seed content is shown. */
  updatedAt: Date | null;
};

export async function readDocument(): Promise<DocumentData> {
  try {
    const [content, stat] = await Promise.all([
      fs.readFile(DOC_PATH, "utf8"),
      fs.stat(DOC_PATH).catch(() => null),
    ]);
    return { content, updatedAt: stat?.mtime ?? null };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      return { content: WELCOME, updatedAt: null };
    }
    throw err;
  }
}

/** Atomic write (tmp + rename), then delete media files no longer referenced. */
export async function writeDocument(markdown: string): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DOC_PATH}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmp, markdown, "utf8");
  await fs.rename(tmp, DOC_PATH);
  await removeUnreferencedMedia(markdown);
}

export function mediaFilePath(id: string): string | null {
  if (!MEDIA_ID_RE.test(id)) return null;
  return path.join(MEDIA_DIR, id);
}

export async function removeMediaFile(id: string): Promise<boolean> {
  const file = mediaFilePath(id);
  if (!file) return false;
  await fs.rm(file, { force: true });
  return true;
}

/** Delete stored media that no longer appears in the document. */
async function removeUnreferencedMedia(markdown: string): Promise<void> {
  const referenced = new Set<string>();
  for (const m of markdown.matchAll(MEDIA_REF_RE)) {
    referenced.add(m[1]);
  }
  let names: string[] = [];
  try {
    names = await fs.readdir(MEDIA_DIR);
  } catch {
    return; // no media dir yet
  }
  await Promise.all(
    names
      .filter((n) => MEDIA_ID_RE.test(n) && !referenced.has(n))
      .map((n) => fs.rm(path.join(MEDIA_DIR, n), { force: true })),
  );
}
