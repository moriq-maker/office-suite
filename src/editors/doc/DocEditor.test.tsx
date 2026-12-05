import { describe, it, expect, vi } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Editor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { DocEditor } from './DocEditor'
import { StorageError, type FileRecord } from '../../store/fileStore'

const record: FileRecord = {
  id: '1', kind: 'doc', name: 'T', updatedAt: 1,
  content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'こんにちは' }] }] },
}

async function setup(onChange = vi.fn().mockResolvedValue(undefined)) {
  let editor!: Editor
  render(<DocEditor record={record} onChange={onChange} onReady={(e) => (editor = e)} />)
  await waitFor(() => expect(editor).toBeDefined())
  return { editor, onChange }
}

describe('DocEditor', () => {
  it('shows existing content and 保存済み status', async () => {
    const { editor } = await setup()
    expect(editor.getText()).toContain('こんにちは')
    expect(screen.getByText('保存済み')).toBeInTheDocument()
  })

  it('editing calls onChange with the new JSON after the debounce', async () => {
    const { editor, onChange } = await setup()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      act(() => { editor.commands.insertContent('追加') })
      await act(async () => { await vi.advanceTimersByTimeAsync(900) })
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(JSON.stringify(onChange.mock.calls[0][0])).toContain('追加')
    } finally {
      vi.useRealTimers()
    }
  })

  it('clicking 太字 bolds the selection', async () => {
    const user = userEvent.setup()
    const { editor } = await setup()
    act(() => { editor.commands.selectAll() })
    await user.click(screen.getByRole('button', { name: '太字' }))
    expect(JSON.stringify(editor.getJSON())).toContain('"type":"bold"')
  })

  it('clicking 表 inserts a 3x3 table', async () => {
    const user = userEvent.setup()
    const { editor } = await setup()
    await user.click(screen.getByRole('button', { name: '表' }))
    const table = (editor.getJSON().content as JSONContent[]).find((n) => n.type === 'table')!
    expect(table.content).toHaveLength(3)
    expect(table.content!.every((row: JSONContent) => row.content!.length === 3)).toBe(true)
  })

  it('shows 保存エラー when saving fails', async () => {
    const { editor } = await setup(vi.fn().mockRejectedValue(new Error('x')))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      act(() => { editor.commands.insertContent('x') })
      await act(async () => { await vi.advanceTimersByTimeAsync(900) })
      expect(screen.getByText(/保存エラー/)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('quota failure shows 容量不足 and keeps the content in the editor', async () => {
    const { editor } = await setup(vi.fn().mockRejectedValue(new StorageError('full', true)))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      act(() => { editor.commands.insertContent('大事な文章') })
      await act(async () => { await vi.advanceTimersByTimeAsync(900) })
      expect(screen.getByText(/容量不足のため保存できません/)).toBeInTheDocument()
      expect(editor.getText()).toContain('大事な文章')
    } finally {
      vi.useRealTimers()
    }
  })
})
