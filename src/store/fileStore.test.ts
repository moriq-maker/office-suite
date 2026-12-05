import { describe, it, expect, vi } from 'vitest'
import * as idb from 'idb-keyval'
import { createFileStore, StorageError } from './fileStore'

vi.mock('idb-keyval', async (importOriginal) => {
  const orig = await importOriginal<typeof import('idb-keyval')>()
  return { ...orig, set: vi.fn(orig.set) }
})

describe('FileStore', () => {
  it('create then get returns the same content', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'メモ', { a: 1 })
    const got = await store.get(rec.id)
    expect(got?.name).toBe('メモ')
    expect(got?.kind).toBe('doc')
    expect(got?.content).toEqual({ a: 1 })
  })

  it('list returns newest updatedAt first', async () => {
    const store = createFileStore()
    const a = await store.create('doc', 'A', 1)
    await new Promise((r) => setTimeout(r, 5))
    const b = await store.create('doc', 'B', 2)
    const ids = (await store.list()).map((r) => r.id)
    expect(ids.indexOf(b.id)).toBeLessThan(ids.indexOf(a.id))
  })

  it('save updates content and bumps updatedAt', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'old')
    await new Promise((r) => setTimeout(r, 5))
    await store.save({ ...rec, content: 'new' })
    const got = await store.get(rec.id)
    expect(got?.content).toBe('new')
    expect(got!.updatedAt).toBeGreaterThan(rec.updatedAt)
  })

  it('remove makes get return undefined', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 1)
    await store.remove(rec.id)
    expect(await store.get(rec.id)).toBeUndefined()
    expect((await store.list()).some((r) => r.id === rec.id)).toBe(false)
  })

  it('save failure throws StorageError and keeps the stored record', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'kept')
    vi.mocked(idb.set).mockRejectedValueOnce(new DOMException('full', 'QuotaExceededError'))
    const err = await store.save({ ...rec, content: 'lost' }).catch((e) => e)
    expect(err).toBeInstanceOf(StorageError)
    expect(err.quota).toBe(true)
    expect((await store.get(rec.id))?.content).toBe('kept')
  })

  it('a draft is returned by get and list until a real save clears it', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'saved')
    store.saveDraft(rec.id, 'draft')
    expect((await store.get(rec.id))?.content).toBe('draft')
    expect((await store.list()).find((r) => r.id === rec.id)?.content).toBe('draft')
    await store.save({ ...rec, content: 'saved2' })
    expect((await store.get(rec.id))?.content).toBe('saved2')
  })

  it('remove also discards the draft', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'x')
    store.saveDraft(rec.id, 'draft')
    await store.remove(rec.id)
    expect(localStorage.getItem('draft:' + rec.id)).toBeNull()
  })

  it('saveDraft never throws when localStorage is full', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'x')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(() => store.saveDraft(rec.id, 'big')).not.toThrow()
    spy.mockRestore()
    expect((await store.get(rec.id))?.content).toBe('x')
  })

  it('a draft written while a save is in flight survives that save', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'v0')
    const saving = store.save({ ...rec, content: 'v1' })
    store.saveDraft(rec.id, 'v2') // typed while v1 is still being written
    await saving
    expect((await store.get(rec.id))?.content).toBe('v2')
  })

  it('a draft left by an earlier session is cleared by the next successful save', async () => {
    const store = createFileStore()
    const rec = await store.create('doc', 'A', 'saved')
    localStorage.setItem('draft:' + rec.id, JSON.stringify({ content: 'stale', seq: 1 }))
    await store.save({ ...rec, content: 'saved2' })
    expect((await store.get(rec.id))?.content).toBe('saved2')
  })
})
