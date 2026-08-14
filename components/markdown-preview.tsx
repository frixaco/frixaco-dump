// Renders markdown with flat styling. Used by the public page (server)
// and by the editor's preview toggle (client) — keep it free of server-only
// imports and directives so it works in both contexts.

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { extOfName, isMediaUrl, mediaKindOfName } from "@/lib/media";
import { DownloadIcon } from "./download-icon";

/** Filename for the download attribute: use the label when it looks like a
 *  file name, otherwise fall back to the uuid basename. */
function downloadName(src: string, label: string): string {
  if (label && /\.[a-z0-9]{1,8}$/i.test(label)) return label;
  return src.split("/").pop() ?? "download";
}

function Download({ src, name }: { src: string; name: string }) {
  return (
    <a
      href={src}
      download={name}
      title={`download ${name}`}
      aria-label={`download ${name}`}
      className="flex h-7 w-7 items-center justify-center border border-line bg-paper text-ink hover:bg-accent"
    >
      <DownloadIcon />
    </a>
  );
}

function MediaItem({ src, label = "" }: { src: string; label?: string }) {
  const kind = mediaKindOfName(src);
  const name = downloadName(src, label);

  if (kind === "image") {
    return (
      <div className="media-item relative">
        <img src={src} alt={label} loading="lazy" />
        <span className="absolute top-0 right-0">
          <Download src={src} name={name} />
        </span>
      </div>
    );
  }
  if (kind === "video") {
    return (
      <div className="media-item relative">
        <video src={src} controls preload="metadata" playsInline />
        <span className="absolute top-0 right-0">
          <Download src={src} name={name} />
        </span>
      </div>
    );
  }
  if (kind === "audio") {
    return (
      <div className="media-item flex items-center gap-2">
        <audio src={src} controls preload="metadata" className="flex-1" />
        <Download src={src} name={name} />
      </div>
    );
  }
  return (
    <a href={src} download={name} className="media-file">
      <span className="media-file-glyph" aria-hidden>↓</span>
      <span className="flex-1 truncate">{label || src}</span>
      <span className="media-file-ext">{extOfName(src) || "file"}</span>
    </a>
  );
}

export function MarkdownPreview({ markdown }: { markdown: string }) {
  return (
    <div className="dump-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          img: ({ src, alt }) => {
            if (typeof src !== "string") return null;
            return isMediaUrl(src)
              ? <MediaItem src={src} label={alt ?? ""} />
              : <img src={src} alt={alt ?? ""} loading="lazy" />;
          },
          a: ({ href, children }) => {
            const url = href ?? "";
            if (isMediaUrl(url)) {
              return (
                <MediaItem
                  src={url}
                  label={typeof children === "string" ? children : ""}
                />
              );
            }
            const external = /^https?:\/\//.test(url);
            return (
              <a
                href={url}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
