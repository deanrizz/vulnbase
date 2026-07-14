import type { ContentBlock } from "@/lib/db/schema";

const HEADING_STYLE: Record<1 | 2 | 3, string> = {
  1: "text-[20px] font-bold text-text-heading mt-2",
  2: "text-[17px] font-bold text-text-heading mt-1",
  3: "text-[15px] font-semibold text-text-primary",
};

type InlineToken = { kind: "text" | "bold" | "italic" | "code"; text: string };

const INLINE_PATTERN = /\*\*(.+?)\*\*|`(.+?)`|_(.+?)_/g;

/** Parses the lightweight **bold** / `code` / _italic_ markup lib/writeups/extractContent.ts emits into styled spans. Never HTML — plain string in, React nodes out. */
function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) tokens.push({ kind: "text", text: text.slice(lastIndex, index) });
    if (match[1] !== undefined) tokens.push({ kind: "bold", text: match[1] });
    else if (match[2] !== undefined) tokens.push({ kind: "code", text: match[2] });
    else if (match[3] !== undefined) tokens.push({ kind: "italic", text: match[3] });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) tokens.push({ kind: "text", text: text.slice(lastIndex) });
  return tokens;
}

function InlineText({ text }: { text: string }) {
  return (
    <>
      {tokenizeInline(text).map((t, i) => {
        if (t.kind === "bold") {
          return (
            <strong key={i} className="font-semibold text-text-primary">
              {t.text}
            </strong>
          );
        }
        if (t.kind === "italic") {
          return (
            <em key={i} className="italic">
              {t.text}
            </em>
          );
        }
        if (t.kind === "code") {
          return (
            <code key={i} className="font-mono text-[12.5px] px-1.5 py-0.5 rounded-[3px] bg-elevated text-accent">
              {t.text}
            </code>
          );
        }
        return <span key={i}>{t.text}</span>;
      })}
    </>
  );
}

export default function ContentBlocks({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, i) => {
        if (block.type === "heading") {
          return (
            <p key={i} className={HEADING_STYLE[block.level]}>
              <InlineText text={block.text} />
            </p>
          );
        }

        if (block.type === "paragraph") {
          return (
            <p key={i} className="text-[14px] leading-[1.7] text-text-body">
              <InlineText text={block.text} />
            </p>
          );
        }

        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag key={i} className={`text-[14px] leading-[1.7] text-text-body pl-5 flex flex-col gap-1.5 ${block.ordered ? "list-decimal" : "list-disc"}`}>
              {block.items.map((item, j) => (
                <li key={j}>
                  <InlineText text={item} />
                </li>
              ))}
            </ListTag>
          );
        }

        if (block.type === "code") {
          return (
            <div key={i} className="border border-border rounded-[4px] overflow-hidden">
              <div className="bg-panel border-b border-border px-3 py-1.5">
                <span className="text-[10px] uppercase tracking-wide font-semibold text-text-muted">
                  {block.language || "text"}
                </span>
              </div>
              <pre className="bg-[#0a0c0f] p-3.5 overflow-x-auto">
                <code className="font-mono text-[12.5px] leading-[1.6] text-text-body whitespace-pre">
                  {block.tokens
                    ? block.tokens.map((t, j) => (
                        <span key={j} style={t.color ? { color: t.color } : undefined}>
                          {t.text}
                        </span>
                      ))
                    : block.code}
                </code>
              </pre>
            </div>
          );
        }

        // image
        if (block.url) {
          return (
            <figure key={i} className="rounded-[4px] border border-border overflow-hidden bg-elevated">
              <div className="flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- hotlinked from the source writeup's own CDN, not a local asset next/image can optimize */}
                <img
                  src={block.url}
                  alt={block.caption}
                  className="max-w-full max-h-[480px] w-auto h-auto object-contain"
                  loading="lazy"
                />
              </div>
              {block.caption && (
                <figcaption className="text-[11.5px] text-text-muted px-3 py-2 border-t border-border">
                  {block.caption}
                </figcaption>
              )}
            </figure>
          );
        }
        return (
          <div
            key={i}
            className="h-[220px] rounded-[4px] border border-dashed border-border flex items-center justify-center relative overflow-hidden"
            style={{
              backgroundImage:
                "repeating-linear-gradient(45deg, var(--color-elevated) 0, var(--color-elevated) 20px, var(--color-panel) 20px, var(--color-panel) 40px)",
            }}
          >
            <span className="font-mono text-[11px] px-2.5 py-1.5 rounded-[3px] bg-panel border border-border text-text-secondary relative z-10">
              {block.caption}
            </span>
          </div>
        );
      })}
    </div>
  );
}
