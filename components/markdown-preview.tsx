// Renders markdown with flat styling. Used by the public page (server)
// and by the editor's preview toggle (client) — keep it free of server-only
// imports and directives so it works in both contexts.

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { extOfName, mediaKindOfName } from "@/lib/media";

function MediaItem({ src, label = "" }: { src: string; label?: string }) {
  const kind = mediaKindOfName(src);
  if (kind === "image") return <img src={src} alt={label} loading="lazy" />;
  if (kind === "video") {
    return <video src={src} controls preload="metadata" playsInline />;
  }
  if (kind === "audio") {
    return <audio src={src} controls preload="metadata" />;
  }
  return (
    <a
      href={src}
      className="media-file"
      target="_blank"
      rel="noopener noreferrer"
    >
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
            return src.startsWith("/media/")
              ? <MediaItem src={src} label={alt ?? ""} />
              : <img src={src} alt={alt ?? ""} loading="lazy" />;
          },
          a: ({ href, children }) => {
            const url = href ?? "";
            if (url.startsWith("/media/")) {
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
