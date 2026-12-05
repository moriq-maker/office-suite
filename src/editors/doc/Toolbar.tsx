import { useRef } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'

function Btn(props: { label: string; text?: string; active?: boolean; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={props.active}
      className={props.active ? 'is-active' : ''}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
    >
      {props.text ?? props.label}
    </button>
  )
}

export function Toolbar({ editor }: { editor: Editor }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      h1: e.isActive('heading', { level: 1 }),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
    }),
  })
  const chain = () => editor.chain().focus()

  const insertImage = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => chain().setImage({ src: String(reader.result) }).run()
    reader.readAsDataURL(file)
  }

  return (
    <div className="doc-toolbar" role="toolbar" aria-label="書式">
      <Btn label="太字" text="B" active={s.bold} onClick={() => chain().toggleBold().run()} />
      <Btn label="斜体" text="I" active={s.italic} onClick={() => chain().toggleItalic().run()} />
      <Btn label="下線" text="U" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
      <Btn label="見出し1" text="H1" active={s.h1} onClick={() => chain().toggleHeading({ level: 1 }).run()} />
      <Btn label="見出し2" text="H2" active={s.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()} />
      <Btn label="見出し3" text="H3" active={s.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()} />
      <Btn label="箇条書き" text="• 一覧" active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
      <Btn label="番号付き" text="1. 一覧" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
      <Btn label="表" onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run()} />
      <Btn label="画像" onClick={() => fileInput.current?.click()} />
      <Btn label="左揃え" text="⇤" onClick={() => chain().setTextAlign('left').run()} />
      <Btn label="中央揃え" text="↔" onClick={() => chain().setTextAlign('center').run()} />
      <Btn label="右揃え" text="⇥" onClick={() => chain().setTextAlign('right').run()} />
      <Btn label="印刷" onClick={() => window.print()} />
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="画像ファイル"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) insertImage(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}
