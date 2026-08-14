// Server-only filesystem storage for the single document and its media.
// On Railway this lives on a volume mounted at /data (DATA_DIR=/data).

import { promises as fs } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DOC_PATH = path.join(DATA_DIR, "document.md");
export const MEDIA_DIR = path.join(DATA_DIR, "media");
export const SNAPSHOT_DIR = path.join(DATA_DIR, "snapshots");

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

// --- snapshots: published shares of the document at a point in time ---------
// A snapshot is `<slug>.md` plus hard links of the media it references in
// `<slug>/media/`. Hard links cost no extra disk and stay alive when the live
// document deletes or GCs the original file.

/** Slugs we generate: `<doc-title>-<date>-<hash>` — validate before use. */
const SLUG_SRC = "[a-z0-9-]{1,80}";
const SNAPSHOT_SLUG_RE = new RegExp(`^${SLUG_SRC}$`);
const SNAP_MEDIA_REF_RE = new RegExp(
  `/snapshots/${SLUG_SRC}/media/(${MEDIA_ID_SRC})`,
  "g",
);

function docTitleOf(markdown: string): string {
  const m = /^#\s+(.+)$/m.exec(markdown);
  return m ? m[1].trim() : "";
}

function slugify(title: string): string {
  const s = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return s || "doc";
}

export async function readSnapshot(
  slug: string,
): Promise<{ content: string; publishedAt: Date | null } | null> {
  if (!SNAPSHOT_SLUG_RE.test(slug)) return null;
  const file = path.join(SNAPSHOT_DIR, `${slug}.md`);
  try {
    const [content, stat] = await Promise.all([
      fs.readFile(file, "utf8"),
      fs.stat(file).catch(() => null),
    ]);
    return { content, publishedAt: stat?.mtime ?? null };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return null;
    throw err;
  }
}

/**
 * Publishes the given markdown as an immutable snapshot. Media references are
 * hard-linked into the snapshot so the share survives later deletions, and
 * their URLs are rewritten to the snapshot's own route. Returns the slug.
 */
export async function publishSnapshot(markdown: string): Promise<string> {
  const refs = new Set<string>();
  for (const m of markdown.matchAll(MEDIA_REF_RE)) refs.add(m[1]);

  await fs.mkdir(SNAPSHOT_DIR, { recursive: true });
  const date = new Date().toISOString().slice(0, 10);
  const base = `${slugify(docTitleOf(markdown))}-${date}`;
  let slug = "";
  for (let i = 0; i < 10; i++) {
    // hex: always lowercase alphanumerics — no dash collisions with the slug format
    const candidate = `${base}-${randomBytes(3).toString("hex")}`;
    if (!(await exists(path.join(SNAPSHOT_DIR, `${candidate}.md`)))) {
      slug = candidate;
      break;
    }
  }
  if (!slug) throw new Error("could not allocate a snapshot slug");

  await fs.writeFile(
    path.join(SNAPSHOT_DIR, `${slug}.md`),
    markdown.replace(MEDIA_REF_RE, `/snapshots/${slug}/media/$1`),
    "utf8",
  );

  const mediaDir = path.join(SNAPSHOT_DIR, slug, "media");
  if (refs.size > 0) await fs.mkdir(mediaDir, { recursive: true });
  await Promise.all(
    [...refs].map(async (id) => {
      try {
        await fs.link(path.join(MEDIA_DIR, id), path.join(mediaDir, id));
      } catch (err) {
        // Referenced but missing on disk (deleted before save): the share
        // renders a broken link rather than failing the publish.
        if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") throw err;
      }
    }),
  );
  return slug;
}

export function snapshotMediaFilePath(
  slug: string,
  id: string,
): string | null {
  if (!SNAPSHOT_SLUG_RE.test(slug) || !MEDIA_ID_RE.test(id)) return null;
  return path.join(SNAPSHOT_DIR, slug, "media", id);
}

export type SnapshotMeta = {
  slug: string;
  title: string;
  publishedAt: Date | null;
};

/** All published snapshots, newest first. */
export async function listSnapshots(): Promise<SnapshotMeta[]> {
  let names: string[] = [];
  try {
    names = await fs.readdir(SNAPSHOT_DIR);
  } catch {
    return []; // no snapshots yet
  }
  const metas = await Promise.all(
    names
      .filter((n) => n.endsWith(".md"))
      .map(async (n) => {
        const slug = n.slice(0, -3);
        const snap = await readSnapshot(slug);
        return snap
          ? { slug, title: docTitleOf(snap.content) || slug, publishedAt: snap.publishedAt }
          : null;
      }),
  );
  return metas
    .filter((m): m is SnapshotMeta => m !== null)
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
}

/**
 * Replaces the live document with the snapshot: media urls are rewritten back
 * to /media and the snapshot's files are hard-linked into the live media dir
 * (no extra disk). writeDocument then GCs media the new document no longer
 * references — i.e. the previous document is fully wiped. Returns the loaded
 * markdown, or null when the snapshot does not exist.
 */
export async function loadSnapshot(slug: string): Promise<string | null> {
  const snap = await readSnapshot(slug);
  if (!snap) return null;

  const refs = new Set<string>();
  for (const m of snap.content.matchAll(SNAP_MEDIA_REF_RE)) refs.add(m[1]);
  const markdown = snap.content.replace(SNAP_MEDIA_REF_RE, "/media/$1");

  if (refs.size > 0) await fs.mkdir(MEDIA_DIR, { recursive: true });
  await Promise.all(
    [...refs].map(async (id) => {
      try {
        await fs.link(
          path.join(SNAPSHOT_DIR, slug, "media", id),
          path.join(MEDIA_DIR, id),
        );
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code;
        // EEXIST: already in live media; ENOENT: snapshot media was missing
        if (code === "EEXIST" || code === "ENOENT") return;
        throw err;
      }
    }),
  );

  await writeDocument(markdown);
  return markdown;
}

/** Unpublish: remove the snapshot markdown and its media links. */
export async function deleteSnapshot(slug: string): Promise<boolean> {
  if (!SNAPSHOT_SLUG_RE.test(slug)) return false;
  await fs.rm(path.join(SNAPSHOT_DIR, `${slug}.md`), { force: true });
  await fs.rm(path.join(SNAPSHOT_DIR, slug), { recursive: true, force: true });
  return true;
}

async function exists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}
