"use client";

import Image from "@tiptap/extension-image";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";
import { MediaDialog } from "./media-picker";
import { Button, Input } from "./ui";

interface Props {
  label: string;
  lang?: string;
  value: string;
  onChange: (html: string) => void;
}

/** The same rule as on the server: a page of this site, or a secure address. */
const isLink = (text: string) => /^(\/(?!\/)\S*|https:\/\/\S+|mailto:\S+|tel:\S+)$/.test(text);

/** Text editor for articles and pages. It offers only what the server keeps. */
export default function RichText({ label, lang, value, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        underline: false,
        link: { openOnClick: false, autolink: false, isAllowedUri: (url) => isLink(url), HTMLAttributes: { target: null, rel: null } },
      }),
      Image,
    ],
    content: value,
    immediatelyRender: false,
    editorProps: { attributes: { class: "prose min-h-64 p-4 outline-none", role: "textbox", "aria-multiline": "true", "aria-label": label, ...(lang && { lang }) } },
    onUpdate: ({ editor: changed }) => onChange(changed.isEmpty ? "" : changed.getHTML()),
  });
  if (!editor) return null;
  return (
    <div className="rounded-input border border-control focus-within:border-blue-700">
      <Toolbar editor={editor} />
      <div className="max-h-[32rem] overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

const TOOLS: { name: string; text: string; attributes?: object; run: (editor: Editor) => void }[] = [
  { name: "bold", text: "Bold", run: (e) => e.chain().focus().toggleBold().run() },
  { name: "italic", text: "Italic", run: (e) => e.chain().focus().toggleItalic().run() },
  { name: "heading", text: "Heading", attributes: { level: 2 }, run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { name: "heading", text: "Small heading", attributes: { level: 3 }, run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { name: "bulletList", text: "List", run: (e) => e.chain().focus().toggleBulletList().run() },
  { name: "orderedList", text: "Numbers", run: (e) => e.chain().focus().toggleOrderedList().run() },
  { name: "blockquote", text: "Quote", run: (e) => e.chain().focus().toggleBlockquote().run() },
];

function Toolbar({ editor }: { editor: Editor }) {
  const [link, setLink] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => [...TOOLS.map((tool) => e.isActive(tool.name, tool.attributes)), e.isActive("link"), e.can().undo(), e.can().redo()],
  });
  const linkOn = active[TOOLS.length];
  const button = "min-h-10! px-3! text-sm aria-pressed:bg-blue-700 aria-pressed:text-white";

  const saveLink = () => {
    const chain = editor.chain().focus().extendMarkRange("link");
    if (link) chain.setLink({ href: link }).run();
    else chain.unsetLink().run();
    setLink(null);
  };

  return (
    <div className="sticky top-0 border-b border-line bg-surface p-2">
      <div role="toolbar" aria-label="Text format" className="flex flex-wrap gap-1">
        {TOOLS.map((tool, i) => (
          <Button key={tool.text} look="quiet" aria-pressed={active[i]} onClick={() => tool.run(editor)} className={button}>
            {tool.text}
          </Button>
        ))}
        <Button look="quiet" aria-pressed={linkOn} onClick={() => setLink(String(editor.getAttributes("link").href ?? ""))} className={button}>
          Link
        </Button>
        <Button look="quiet" onClick={() => setPicking(true)} className={button}>
          Photo
        </Button>
        <Button look="quiet" disabled={!active[TOOLS.length + 1]} onClick={() => editor.chain().focus().undo().run()} className={button}>
          Undo
        </Button>
        <Button look="quiet" disabled={!active[TOOLS.length + 2]} onClick={() => editor.chain().focus().redo().run()} className={button}>
          Redo
        </Button>
      </div>
      {link !== null && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Input
            autoFocus
            aria-label="Link address"
            placeholder="/machines or https://…"
            value={link}
            onChange={(e) => setLink(e.target.value.trim())}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              // Enter must not send the whole form.
              e.preventDefault();
              if (!link || isLink(link)) saveLink();
            }}
            className="max-w-sm"
          />
          <Button disabled={link !== "" && !isLink(link)} onClick={saveLink}>
            {link ? "Set link" : "Remove link"}
          </Button>
          <Button onClick={() => setLink(null)}>Cancel</Button>
        </div>
      )}
      {picking && (
        <MediaDialog
          kind="IMAGE"
          onClose={() => setPicking(false)}
          onPick={(file) => {
            editor.chain().focus().setImage({ src: file.url, alt: file.altEn ?? "", width: file.width ?? undefined, height: file.height ?? undefined }).run();
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
