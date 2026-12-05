import type { FileRecord } from '../store/fileStore'

export function Tabs(props: {
  tabs: FileRecord[]
  activeId: string | null
  onSelect(id: string): void
  onClose(id: string): void
}) {
  return (
    <div role="tablist" className="tabs">
      {props.tabs.map((t) => (
        <div key={t.id} className={'tabs__item' + (t.id === props.activeId ? ' is-active' : '')}>
          <button role="tab" aria-selected={t.id === props.activeId} onClick={() => props.onSelect(t.id)}>
            {t.name}
          </button>
          <button aria-label={`閉じる ${t.name}`} onClick={() => props.onClose(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
