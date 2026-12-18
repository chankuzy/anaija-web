"use client";

// The one rich-text editor (TipTap). Loaded with next/dynamic where used, so it never weighs on the feed.
// Output is TipTap JSON plus its plain-text mirror; the server sanitises again and is the authority.
// Variants: "full" (headings, lists, quotes, divider) for posts and announcements, "compact" (inline marks and links only).
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isRichDoc, richPlainText, type RichDoc } from "@/lib/content/rich-text";

export interface RichValue {
  doc: RichDoc;
  text: string;
}
export type EditorVariant = "full" | "compact";

/** http(s) and mailto only. A bare domain gets https://, a bare address gets mailto:. */
export function normalizeLink(raw: string): string | null {
  const s = raw.trim();
  if (!s || /\s/.test(s)) return null;
  if (/^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/.test(s)) return `mailto:${s}`;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol === "mailto:") return withScheme;
    if ((u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".")) return u.toString();
  } catch {
    /* not a link */
  }
  return null;
}

const PROSE =
  "outline-none space-y-3 break-words text-[16px] leading-[1.5] text-fg " +
  "[&_h1]:text-[24px] [&_h1]:font-extrabold [&_h1]:leading-[1.2] [&_h1]:tracking-tight " +
  "[&_h2]:text-[20px] [&_h2]:font-bold [&_h2]:leading-[1.25] [&_h2]:tracking-tight " +
  "[&_h3]:text-[17px] [&_h3]:font-bold [&_h3]:leading-[1.3] " +
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:space-y-1 " +
  "[&_blockquote]:space-y-2 [&_blockquote]:rounded-xl [&_blockquote]:bg-white/[0.05] [&_blockquote]:px-4 [&_blockquote]:py-2.5 " +
  "[&_hr]:mx-auto [&_hr]:my-1 [&_hr]:h-[3px] [&_hr]:w-8 [&_hr]:rounded-full [&_hr]:border-0 [&_hr]:bg-white/15 " +
  "[&_a]:underline [&_a]:decoration-current/40 [&_a]:underline-offset-2 " +
  "[&_code]:rounded-md [&_code]:bg-white/[0.08] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em]";

function Tb({ on = false, label, onRun, disabled, children }: { on?: boolean; label: string; onRun: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the selection and focus in the editor
      onClick={onRun}
      className={`press grid h-9 min-w-9 shrink-0 place-items-center rounded-lg px-1.5 text-[14px] font-bold transition-colors disabled:opacity-40 ${
        on ? "bg-white/12 text-fg" : "text-muted hover:bg-white/5"
      }`}
    >
      {children}
    </button>
  );
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const Gap = () => <span aria-hidden className="w-2 shrink-0" />;

export function RichTextEditor({
  initial,
  onChange,
  placeholder = "Write something…",
  disabled = false,
  variant = "full",
  label = "Text",
}: {
  initial?: unknown;
  onChange: (v: RichValue) => void;
  placeholder?: string;
  disabled?: boolean;
  variant?: EditorVariant;
  label?: string;
}) {
  const full = variant === "full";
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [linkBad, setLinkBad] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true, // the toolbar reflects the selection
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        trailingNode: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
        ...(full
          ? { heading: { levels: [1, 2, 3] } }
          : { heading: false, blockquote: false, horizontalRule: false, bulletList: false, orderedList: false, listItem: false, listKeyboardShortcuts: false }),
      }),
    ],
    content: isRichDoc(initial) ? (initial as JSONContent) : undefined,
    editable: !disabled,
    editorProps: {
      attributes: { class: `${full ? "min-h-[160px]" : "min-h-[72px]"} ${PROSE}`, role: "textbox", "aria-multiline": "true", "aria-label": label },
    },
    onUpdate: ({ editor: ed }) => {
      const doc = ed.getJSON() as RichDoc;
      cb.current({ doc, text: richPlainText(doc) });
    },
  });

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  if (!editor) return <div className={`animate-pulse rounded-2xl bg-surface-subtle ${full ? "h-[212px]" : "h-[120px]"}`} />;

  const run = () => editor.chain().focus();
  const openLink = () => {
    setUrl((editor.getAttributes("link").href as string | undefined) ?? "");
    setLinkBad(false);
    setLinkOpen(true);
  };
  const applyLink = () => {
    const href = normalizeLink(url);
    if (!href) {
      setLinkBad(true);
      return;
    }
    if (editor.state.selection.empty && !editor.isActive("link")) {
      run().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      run().extendMarkRange("link").setLink({ href }).run();
    }
    setLinkOpen(false);
  };
  const removeLink = () => {
    run().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  };
  const off = disabled;

  return (
    <div className="space-y-2">
      <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto rounded-2xl bg-surface-subtle p-1">
        <Tb label="Bold" on={editor.isActive("bold")} disabled={off} onRun={() => run().toggleBold().run()}>B</Tb>
        <Tb label="Italic" on={editor.isActive("italic")} disabled={off} onRun={() => run().toggleItalic().run()}><span className="italic">I</span></Tb>
        <Tb label="Underline" on={editor.isActive("underline")} disabled={off} onRun={() => run().toggleUnderline().run()}><span className="underline">U</span></Tb>
        <Tb label="Strikethrough" on={editor.isActive("strike")} disabled={off} onRun={() => run().toggleStrike().run()}><span className="line-through">S</span></Tb>
        <Tb label="Inline code" on={editor.isActive("code")} disabled={off} onRun={() => run().toggleCode().run()}>
          <Svg><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" /></Svg>
        </Tb>
        <Tb label="Link" on={editor.isActive("link") || linkOpen} disabled={off} onRun={openLink}>
          <Svg><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>
        </Tb>
        {full && (
          <>
            <Gap />
            {([1, 2, 3] as const).map((l) => (
              <Tb key={l} label={`Heading ${l}`} on={editor.isActive("heading", { level: l })} disabled={off} onRun={() => run().toggleHeading({ level: l }).run()}>
                <span className="text-[12.5px]">H{l}</span>
              </Tb>
            ))}
            <Gap />
            <Tb label="Bulleted list" on={editor.isActive("bulletList")} disabled={off} onRun={() => run().toggleBulletList().run()}>
              <Svg><circle cx="4" cy="6" r="1.2" /><circle cx="4" cy="12" r="1.2" /><circle cx="4" cy="18" r="1.2" /><path d="M9 6h11M9 12h11M9 18h11" /></Svg>
            </Tb>
            <Tb label="Numbered list" on={editor.isActive("orderedList")} disabled={off} onRun={() => run().toggleOrderedList().run()}>
              <span className="text-[13px] tabular-nums">1.</span>
            </Tb>
            <Tb label="Quote" on={editor.isActive("blockquote")} disabled={off} onRun={() => run().toggleBlockquote().run()}>
              <Svg><path d="M5 6v12M10 8h9M10 12h9M10 16h6" /></Svg>
            </Tb>
            <Tb label="Divider" disabled={off} onRun={() => run().setHorizontalRule().run()}>
              <Svg><path d="M4 12h16" /></Svg>
            </Tb>
          </>
        )}
        <Gap />
        <Tb label="Undo" disabled={off || !editor.can().undo()} onRun={() => run().undo().run()}>
          <Svg><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></Svg>
        </Tb>
        <Tb label="Redo" disabled={off || !editor.can().redo()} onRun={() => run().redo().run()}>
          <Svg><path d="M15 14l5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></Svg>
        </Tb>
      </div>

      {linkOpen && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 rounded-2xl bg-surface-subtle p-1.5">
            <input
              autoFocus
              value={url}
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Paste or type a link"
              aria-label="Link address"
              onChange={(e) => {
                setUrl(e.target.value);
                setLinkBad(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                } else if (e.key === "Escape") {
                  setLinkOpen(false);
                  editor.commands.focus();
                }
              }}
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[15px] text-fg outline-none placeholder:text-muted"
            />
            {editor.isActive("link") && (
              <button type="button" onClick={removeLink} className="press rounded-full px-3 py-2 text-[13.5px] font-bold text-muted">
                Remove
              </button>
            )}
            <button type="button" onClick={applyLink} className="press rounded-full bg-fg px-4 py-2 text-[13.5px] font-bold text-bg">
              Set link
            </button>
          </div>
          {linkBad && <p role="alert" className="px-2 text-secondary text-danger">Enter a valid web or email address.</p>}
        </div>
      )}

      <div className="relative rounded-2xl bg-surface-subtle px-4 py-3">
        {editor.isEmpty && <span aria-hidden className="pointer-events-none absolute left-4 top-3 text-[16px] text-muted">{placeholder}</span>}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
