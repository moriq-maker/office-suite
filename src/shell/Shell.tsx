import { useEffect, useRef, useState } from 'react'
import type { DocKind, FileRecord, FileStore } from '../store/fileStore'
import type { EditorModule } from '../editors/types'
import { FileList } from './FileList'
import { Tabs } from './Tabs'
import './shell.css'

export function Shell({ store, editors }: { store: FileStore; editors: EditorModule[] }) {
  const [files, setFiles] = useState<FileRecord[]>([])
  const [openIds, setOpenIds] = useState<string[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const filesRef = useRef(files)
  filesRef.current = files

  useEffect(() => {
    store.list().then(setFiles)
  }, [store])

  const open = (id: string) => {
    setOpenIds((ids) => (ids.includes(id) ? ids : [...ids, id]))
    setActiveId(id)
    setListOpen(false)
  }

  const close = (id: string) => {
    const ids = openIds.filter((x) => x !== id)
    setOpenIds(ids)
    if (activeId === id) setActiveId(ids[ids.length - 1] ?? null)
  }

  const create = async (kind: DocKind) => {
    const mod = editors.find((e) => e.kind === kind)
    if (!mod) return
    const rec = await store.create(kind, `無題の${mod.label}`, mod.emptyContent())
    setFiles((fs) => [rec, ...fs])
    open(rec.id)
  }

  const remove = async (id: string) => {
    const f = files.find((x) => x.id === id)
    if (!f || !window.confirm(`「${f.name}」を削除しますか?`)) return
    await store.remove(id)
    setFiles((fs) => fs.filter((x) => x.id !== id))
    close(id)
  }

  const saveContent = async (id: string, content: unknown) => {
    const cur = filesRef.current.find((f) => f.id === id)
    if (!cur) return
    const next = { ...cur, content }
    await store.save(next)
    setFiles((fs) => fs.map((f) => (f.id === id ? next : f)))
  }

  const tabs = openIds.map((id) => files.find((f) => f.id === id)).filter((f): f is FileRecord => !!f)
  const active = tabs.find((t) => t.id === activeId)
  const mod = active && editors.find((e) => e.kind === active.kind)

  return (
    <div className={'shell' + (listOpen ? ' shell--list-open' : '')}>
      <button className="shell__toggle" onClick={() => setListOpen((v) => !v)}>
        ファイル
      </button>
      <FileList
        files={files}
        editors={editors}
        activeId={activeId}
        onNew={create}
        onOpen={open}
        onDelete={remove}
      />
      <main className="shell__main">
        <Tabs tabs={tabs} activeId={activeId} onSelect={setActiveId} onClose={close} />
        <div className="shell__editor">
          {active && mod && <mod.Editor key={active.id} record={active} onChange={(c) => saveContent(active.id, c)} onDraft={(c) => store.saveDraft(active.id, c)} />}
          {active && !mod && <p>このファイルを開くエディタがありません。</p>}
          {!active && <p className="shell__empty">左の「新規」からファイルを作成してください。</p>}
        </div>
      </main>
    </div>
  )
}
