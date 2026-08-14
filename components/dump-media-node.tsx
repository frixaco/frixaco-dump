"use client";

// Custom block node for uploaded media. Renders inline in edit mode
// (Obsidian-style preview) and round-trips through markdown:
//
//   image/video/audio  ->  ![name](/media/<id>.<ext>)
//   other files        ->  [name](/media/<id>.<ext>)
//
// The tiptap-markdown parser converts matching <img> / <a> elements into this
// node via the span[data-dump-media] convention.

import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { formatBytes, mediaKindOfUrl } from "@/lib/media";
import { DownloadIcon } from "./download-icon";

function MediaView({ node, deleteNode, selected }: NodeViewProps) {
  const { src, name, kind, size, id } = node.attrs as {
    src: string;
    name: string;
    kind: "image" | "video" | "audio" | "file";
    size: number | null;
    id: string | null;
  };

  return (
    <div
      contentEditable={false}
      className="group relative my-3 border border-line bg-fog"
    >
      {kind === "image" && (
        <img
          src={src}
          alt={name}
          className="block max-h-[60vh] w-full object-contain"
          draggable={false}
        />
      )}
      {kind === "video" && (
        <video
          src={src}
          controls
          preload="metadata"
          playsInline
          className="block max-h-[60vh] w-full bg-ink"
        />
      )}
      {kind === "audio" && (
        <audio src={src} controls preload="metadata" className="block w-full" />
      )}
      {kind === "file" && (
        <a
          href={src}
          download={name || src.split("/").pop()}
          className="flex items-center gap-3 px-3 py-2.5"
        >
          <span className="media-file-glyph" aria-hidden>↓</span>
          <span className="flex-1 truncate">{name || src}</span>
          {size != null && (
            <span className="text-xs text-neutral-500">
              {formatBytes(size)}
            </span>
          )}
        </a>
      )}

      {/* controls: name + remove; always visible when the node is selected */}
      <div
        className={`absolute top-0 right-0 flex max-w-full items-stretch border border-line bg-paper transition-opacity ${
          selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        }`}
      >
        {kind !== "file" && name && (
          <span className="max-w-56 truncate px-2 py-1 text-xs leading-5">
            {name}
          </span>
        )}
        <a
          href={src}
          download={name || src.split("/").pop()}
          title="download"
          aria-label="download"
          className="flex items-center border-l border-line px-2 py-1 text-xs leading-5 hover:bg-accent"
        >
          <DownloadIcon />
        </a>
        <button
          type="button"
          onClick={() => {
            if (id) {
              fetch(`/media/${id}`, { method: "DELETE" }).catch(() => {});
            }
            deleteNode();
          }}
          title="remove"
          className="cursor-pointer border-l border-line px-2 py-1 text-xs leading-5 hover:bg-accent"
        >
          ×
        </button>
      </div>
    </div>
  );
}

export const DumpMedia = Node.create({
  name: "dumpMedia",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      id: { default: null },
      src: { default: "" },
      name: { default: "" },
      kind: { default: "file" },
      size: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-dump-media]",
        getAttrs: (el) => {
          try {
            const attrs = JSON.parse(el.getAttribute("data-dump-media") ?? "{}");
            return {
              id: attrs.id ?? null,
              src: attrs.src ?? "",
              name: attrs.name ?? "",
              kind: attrs.kind ?? "file",
              size: attrs.size ?? null,
            };
          } catch {
            return {};
          }
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const attrs = {
      id: HTMLAttributes.id ?? null,
      src: HTMLAttributes.src ?? "",
      name: HTMLAttributes.name ?? "",
      kind: HTMLAttributes.kind ?? "file",
      size: HTMLAttributes.size ?? null,
    };
    return [
      "span",
      mergeAttributes({ "data-dump-media": JSON.stringify(attrs) }, HTMLAttributes),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MediaView);
  },

  addStorage() {
    return {
      markdown: {
        serialize(state: { write: (s: string) => void; esc: (s: string) => string; closeBlock: (n: unknown) => void }, node: { attrs: { src: string; name: string; kind: string } }) {
          const { src, name, kind } = node.attrs;
          const label = state.esc(name || "media");
          if (kind === "file") {
            state.write(`[${label}](${src})`);
          } else {
            state.write(`![${label}](${src})`);
          }
          state.closeBlock(node);
        },
        parse: {
          updateDOM(element: HTMLElement) {
            element.querySelectorAll('img[src^="/media/"]').forEach((img) => {
              const src = img.getAttribute("src") ?? "";
              const name = img.getAttribute("alt") ?? "";
              img.replaceWith(mediaSpan(src, name));
            });
            element.querySelectorAll('a[href^="/media/"]').forEach((a) => {
              const href = a.getAttribute("href") ?? "";
              a.replaceWith(mediaSpan(href, a.textContent ?? ""));
            });
          },
        },
      },
    };
  },
});

/** Bridge element between markdown-it output and TipTap's parseHTML. */
function mediaSpan(src: string, name: string): HTMLElement {
  const span = document.createElement("span");
  span.setAttribute(
    "data-dump-media",
    JSON.stringify({ src, name, kind: mediaKindOfUrl(src) }),
  );
  return span;
}
