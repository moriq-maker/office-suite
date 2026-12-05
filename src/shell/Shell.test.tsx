import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { ImportError, type EditorModule } from '../editors/types'
import type { DocKind, FileRecord, FileStore } from '../store/fileStore'

function memoryStore(initial: FileRecord[] = []): FileStore {
  const m = new Map(initial.map((r) => [r.id, r]))
  let n = 0
  return {
    list: async () => [...m.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    get: async (id) => m.get(id),
    create: async (kind: DocKind, name, content) => {
      const rec = { id: `id${++n}`, kind, name, content, updatedAt: Date.now() + n }
      m.set(rec.id, rec)
      return rec
    },
    save: async (rec) => void m.set(rec.id, rec),
    remove: async (id) => void m.delete(id),
    saveDraft: vi.fn(),
  }
}

const docModule: EditorModule = {
  kind: 'doc',
  label: '文書',
  extension: 'docx',
  emptyContent: () => ({}),
  Editor: ({ record }) => <div data-testid="editor">editor:{record.name}</div>,
  exportFile: async () => new Blob(),
  importFile: async () => ({}),
}

const rec = (id: string, name: string, kind: DocKind = 'doc'): FileRecord => ({
  id, kind, name, content: {}, updatedAt: 1,
})

beforeEach(() => vi.restoreAllMocks())

describe('Shell', () => {
  it('新規 文書 adds a file to the list and opens it in a tab', async () => {
    const user = userEvent.setup()
    render(<Shell store={memoryStore()} editors={[docModule]} />)
    await user.click(await screen.findByRole('button', { name: '新規 文書' }))
    expect(await screen.findByRole('tab', { name: /無題の文書/ })).toBeInTheDocument()
    expect(screen.getByTestId('editor')).toHaveTextContent('editor:無題の文書')
    expect(screen.getByRole('button', { name: /^開く 無題の文書/ })).toBeInTheDocument()
  })

  it('clicking a tab switches the active editor', async () => {
    const user = userEvent.setup()
    render(<Shell store={memoryStore([rec('a', 'A'), rec('b', 'B')])} editors={[docModule]} />)
    await user.click(await screen.findByRole('button', { name: '開く A' }))
    await user.click(screen.getByRole('button', { name: '開く B' }))
    expect(screen.getAllByRole('tab')).toHaveLength(2)
    expect(screen.getByTestId('editor')).toHaveTextContent('editor:B')
    await user.click(screen.getByRole('tab', { name: 'A' }))
    expect(screen.getByTestId('editor')).toHaveTextContent('editor:A')
  })

  it('closing a tab keeps the file in the list', async () => {
    const user = userEvent.setup()
    render(<Shell store={memoryStore([rec('a', 'A')])} editors={[docModule]} />)
    await user.click(await screen.findByRole('button', { name: '開く A' }))
    await user.click(screen.getByRole('button', { name: '閉じる A' }))
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '開く A' })).toBeInTheDocument()
  })

  it('deleting a file after confirm removes list entry and tab', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Shell store={memoryStore([rec('a', 'A')])} editors={[docModule]} />)
    await user.click(await screen.findByRole('button', { name: '開く A' }))
    await user.click(screen.getByRole('button', { name: '削除 A' }))
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '開く A' })).not.toBeInTheDocument()
  })

  it('declining the delete confirm keeps the file', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Shell store={memoryStore([rec('a', 'A')])} editors={[docModule]} />)
    await user.click(await screen.findByRole('button', { name: '削除 A' }))
    expect(screen.getByRole('button', { name: '開く A' })).toBeInTheDocument()
  })

  it('only kinds with a registered editor get a 新規 button', async () => {
    render(<Shell store={memoryStore()} editors={[docModule]} />)
    const bar = await screen.findByRole('button', { name: '新規 文書' })
    expect(bar).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /新規 表/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /新規 スライド/ })).not.toBeInTheDocument()
    expect(within(document.body).getAllByRole('button', { name: /^新規/ })).toHaveLength(1)
  })

  it('passes editor drafts to store.saveDraft for that file', async () => {
    const user = userEvent.setup()
    const store = memoryStore([rec('a', 'A')])
    const draftModule: EditorModule = {
      ...docModule,
      Editor: ({ onDraft }) => <button onClick={() => onDraft('typed')}>type</button>,
    }
    render(<Shell store={store} editors={[draftModule]} />)
    await user.click(await screen.findByRole('button', { name: '開く A' }))
    await user.click(screen.getByRole('button', { name: 'type' }))
    expect(store.saveDraft).toHaveBeenCalledWith('a', 'typed')
  })

  it('書き出し downloads <name>.<ext> built from the latest stored content', async () => {
    const user = userEvent.setup()
    const store = memoryStore([rec('a', 'A')])
    vi.spyOn(store, 'get').mockResolvedValue({ ...rec('a', 'A'), content: 'latest-with-draft' })
    const exportFile = vi.fn(async () => new Blob(['x']))
    const exportModule: EditorModule = { ...docModule, exportFile }
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    let downloadName = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadName = this.download
    })
    render(<Shell store={store} editors={[exportModule]} />)
    await user.click(await screen.findByRole('button', { name: '開く A' }))
    await user.click(screen.getByRole('button', { name: '書き出し (.docx)' }))
    await vi.waitFor(() => expect(downloadName).toBe('A.docx'))
    expect(exportFile).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', content: 'latest-with-draft' }))
  })

  it('shows a Japanese error when export fails', async () => {
    const user = userEvent.setup()
    const failing: EditorModule = { ...docModule, exportFile: async () => { throw new Error('x') } }
    render(<Shell store={memoryStore([rec('a', 'A')])} editors={[failing]} />)
    await user.click(await screen.findByRole('button', { name: '開く A' }))
    await user.click(screen.getByRole('button', { name: '書き出し (.docx)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('書き出しに失敗しました')
  })

  it('importing a file creates and opens a file named after it', async () => {
    const user = userEvent.setup()
    const importFile = vi.fn(async () => ({ imported: true }))
    const store = memoryStore()
    render(<Shell store={store} editors={[{ ...docModule, importFile }]} />)
    await user.upload(await screen.findByLabelText('インポートするファイル'), new File(['x'], 'メモ.docx'))
    expect(await screen.findByRole('tab', { name: 'メモ' })).toBeInTheDocument()
    expect(importFile).toHaveBeenCalledTimes(1)
    expect((await store.list())[0]).toMatchObject({ name: 'メモ', kind: 'doc', content: { imported: true } })
  })

  it('a failed import shows the message and creates no file', async () => {
    const user = userEvent.setup()
    const store = memoryStore()
    const bad = { ...docModule, importFile: async () => { throw new ImportError('docxとして読み込めません') } }
    render(<Shell store={store} editors={[bad]} />)
    await user.upload(await screen.findByLabelText('インポートするファイル'), new File(['x'], 'bad.docx'))
    expect(await screen.findByRole('alert')).toHaveTextContent('docxとして読み込めません')
    expect(await store.list()).toHaveLength(0)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })
})
