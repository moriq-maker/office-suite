import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import type { FileRecord } from '../../store/fileStore'
import { docExtensions } from './extensions'
import { Toolbar } from './Toolbar'
import { useAutosave } from './useAutosave'
import './doc.css'
import './print.css'

export function DocEditor(props: {
  record: FileRecord
  onChange(content: unknown): Promise<void>
  onDraft?(content: unknown): void
  onReady?(editor: Editor): void
}) {
  const autosave = useAutosave({ save: props.onChange, onDraft: props.onDraft })
  const editor = useEditor({
    extensions: docExtensions,
    content: props.record.content as object,
    onCreate: ({ editor }) => props.onReady?.(editor),
    onUpdate: ({ editor }) => autosave.schedule(editor.getJSON()),
  })

  const label =
    autosave.status === 'saved' ? '保存済み' : autosave.status === 'saving' ? '保存中…' : `保存エラー: ${autosave.errorMessage ?? ''}`

  return (
    <div className="doc-editor">
      {editor && <Toolbar editor={editor} />}
      <div className="doc-editor__page">
        <EditorContent editor={editor} />
      </div>
      <div className={'doc-editor__status doc-editor__status--' + autosave.status}>{label}</div>
    </div>
  )
}
