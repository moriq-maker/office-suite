import { del, get, getMany, keys, set } from 'idb-keyval'

export type DocKind = 'doc' | 'sheet' | 'slide'

export interface FileRecord {
  id: string
  kind: DocKind
  name: string
  content: unknown
  updatedAt: number
}

export class StorageError extends Error {}

export interface FileStore {
  list(): Promise<FileRecord[]>
  get(id: string): Promise<FileRecord | undefined>
  create(kind: DocKind, name: string, content: unknown): Promise<FileRecord>
  save(rec: FileRecord): Promise<void>
  remove(id: string): Promise<void>
}

const PREFIX = 'file:'
const key = (id: string) => PREFIX + id

async function write(rec: FileRecord): Promise<void> {
  try {
    await set(key(rec.id), rec)
  } catch (e) {
    throw new StorageError(e instanceof Error ? e.message : '保存に失敗しました')
  }
}

export function createFileStore(): FileStore {
  return {
    async list() {
      const ks = (await keys()).filter((k) => typeof k === 'string' && k.startsWith(PREFIX))
      const recs = (await getMany<FileRecord>(ks)).filter((r): r is FileRecord => !!r)
      return recs.sort((a, b) => b.updatedAt - a.updatedAt)
    },
    get: (id) => get<FileRecord>(key(id)),
    async create(kind, name, content) {
      const rec: FileRecord = { id: crypto.randomUUID(), kind, name, content, updatedAt: Date.now() }
      await write(rec)
      return rec
    },
    save: (rec) => write({ ...rec, updatedAt: Date.now() }),
    async remove(id) {
      await del(key(id))
    },
  }
}
