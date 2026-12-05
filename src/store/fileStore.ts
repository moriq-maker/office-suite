import { del, get, getMany, keys, set } from 'idb-keyval'

export type DocKind = 'doc' | 'sheet' | 'slide'

export interface FileRecord {
  id: string
  kind: DocKind
  name: string
  content: unknown
  updatedAt: number
}

export class StorageError extends Error {
  readonly quota: boolean
  constructor(message: string, quota = false) {
    super(message)
    this.quota = quota
  }
}

export interface FileStore {
  list(): Promise<FileRecord[]>
  get(id: string): Promise<FileRecord | undefined>
  create(kind: DocKind, name: string, content: unknown): Promise<FileRecord>
  save(rec: FileRecord): Promise<void>
  remove(id: string): Promise<void>
  /** Synchronous best-effort backup of unsaved content; survives a page unload that IndexedDB may not. */
  saveDraft(id: string, content: unknown): void
}

const PREFIX = 'file:'
const key = (id: string) => PREFIX + id
const draftKey = (id: string) => 'draft:' + id

function readDraft(id: string): { content: unknown } | undefined {
  try {
    const raw = localStorage.getItem(draftKey(id))
    return raw ? (JSON.parse(raw) as { content: unknown }) : undefined
  } catch {
    return undefined
  }
}

function withDraft(rec: FileRecord | undefined): FileRecord | undefined {
  if (!rec) return rec
  const d = readDraft(rec.id)
  return d ? { ...rec, content: d.content } : rec
}

async function write(rec: FileRecord): Promise<void> {
  try {
    await set(key(rec.id), rec)
    try {
      localStorage.removeItem(draftKey(rec.id))
    } catch {
      /* ignore */
    }
  } catch (e) {
    const err = e as { name?: string; message?: string }
    throw new StorageError(err?.message || '保存に失敗しました', err?.name === 'QuotaExceededError')
  }
}

export function createFileStore(): FileStore {
  return {
    async list() {
      const ks = (await keys()).filter((k) => typeof k === 'string' && k.startsWith(PREFIX))
      const recs = (await getMany<FileRecord>(ks)).filter((r): r is FileRecord => !!r)
      return recs.map((r) => withDraft(r)!).sort((a, b) => b.updatedAt - a.updatedAt)
    },
    get: async (id) => withDraft(await get<FileRecord>(key(id))),
    async create(kind, name, content) {
      const rec: FileRecord = { id: crypto.randomUUID(), kind, name, content, updatedAt: Date.now() }
      await write(rec)
      return rec
    },
    save: (rec) => write({ ...rec, updatedAt: Date.now() }),
    async remove(id) {
      await del(key(id))
      try {
        localStorage.removeItem(draftKey(id))
      } catch {
        /* ignore */
      }
    },
    saveDraft(id, content) {
      try {
        localStorage.setItem(draftKey(id), JSON.stringify({ content, at: Date.now() }))
      } catch {
        /* best effort: quota or privacy mode */
      }
    },
  }
}
