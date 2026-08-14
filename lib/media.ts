// Shared media helpers — used on both the server and in the client editor.
// Keep this module free of Node-only imports.

export type MediaKind = "image" | "video" | "audio" | "file";

export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB

const IMAGE_EXT = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp", "ico",
]);
const VIDEO_EXT = new Set(["mp4", "webm", "mov", "m4v", "mkv", "avi"]);
const AUDIO_EXT = new Set(["mp3", "wav", "ogg", "m4a", "flac", "opus", "aac"]);

const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", svg: "image/svg+xml", avif: "image/avif",
  bmp: "image/bmp", ico: "image/x-icon",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
  m4v: "video/mp4", mkv: "video/x-matroska", avi: "video/x-msvideo",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4",
  flac: "audio/flac", opus: "audio/opus", aac: "audio/aac",
  pdf: "application/pdf", zip: "application/zip", txt: "text/plain",
  md: "text/markdown", json: "application/json", csv: "text/csv",
};

export function extOfName(name: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

export function mediaKindOfName(name: string): MediaKind {
  const ext = extOfName(name);
  if (IMAGE_EXT.has(ext)) return "image";
  if (VIDEO_EXT.has(ext)) return "video";
  if (AUDIO_EXT.has(ext)) return "audio";
  return "file";
}

/** Media kind for a `/media/<id>.<ext>` URL. */
export function mediaKindOfUrl(url: string): MediaKind {
  const pathname = url.split(/[?#]/, 1)[0];
  return mediaKindOfName(pathname);
}

/** True for uploaded media — live (/media/<id>) or inside a snapshot
 *  (/snapshots/<slug>/media/<id>). */
export function isMediaUrl(url: string): boolean {
  return /^\/media\//.test(url) || /^\/snapshots\/[a-z0-9-]+\/media\//.test(url);
}

export function mimeOfName(name: string): string {
  return MIME[extOfName(name)] ?? "application/octet-stream";
}

/** Keep the client-supplied file name safe to store and display. */
export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "file";
  const clean = base.replace(/[^\w.\- ]+/g, "").trim().slice(0, 120);
  return clean || "file";
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n;
  let i = -1;
  do { v /= 1024; i++; } while (v >= 1024 && i < units.length - 1);
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${units[i]}`;
}
