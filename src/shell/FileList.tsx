import type { FileRecord } from '../store/fileStore'
import type { ReactNode } from 'react'
import type { EditorModule } from '../editors/types'

export function FileList(props: {
  files: FileRecord[]
  editors: EditorModule[]
  activeId: string | null
  onNew(kind: EditorModule['kind']): void
  onOpen(id: string): void
  onDelete(id: string): void
  importSlot?: ReactNode
}) {
  const labelOf = (kind: string) => props.editors.find((e) => e.kind === kind)?.label ?? kind
  return (
    <aside className="file-list">
      <div className="file-list__new">
        {props.editors.map((e) => (
          <button key={e.kind} onClick={() => props.onNew(e.kind)}>
            新規 {e.label}
          </button>
        ))}
        {props.importSlot}
      </div>
      <ul>
        {props.files.map((f) => (
          <li key={f.id} className={f.id === props.activeId ? 'is-active' : ''}>
            <button className="file-list__open" aria-label={`開く ${f.name}`} onClick={() => props.onOpen(f.id)}>
              <span className="file-list__kind">{labelOf(f.kind)}</span> {f.name}
            </button>
            <button aria-label={`削除 ${f.name}`} onClick={() => props.onDelete(f.id)}>
              🗑
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
