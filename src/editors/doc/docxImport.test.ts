import { describe, it, expect } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { docToDocx } from './docxExport'
import { docxToDoc } from './docxImport'
import { ImportError } from '../types'

const text = (t: string, marks?: JSONContent['marks']): JSONContent => ({ type: 'text', text: t, marks })
const p = (...c: JSONContent[]): JSONContent => ({ type: 'paragraph', content: c })
const cell = (t: string): JSONContent => ({ type: 'tableCell', content: [p(text(t))] })

const fixture: JSONContent = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [text('見出し')] },
    p(text('太字の日本語', [{ type: 'bold' }]), text(' と普通')),
    {
      type: 'bulletList',
      content: [
        { type: 'listItem', content: [p(text('一つ目'))] },
        { type: 'listItem', content: [p(text('二つ目'))] },
      ],
    },
    {
      type: 'table',
      content: [
        { type: 'tableRow', content: [cell('甲'), cell('乙')] },
        { type: 'tableRow', content: [cell('丙'), cell('丁')] },
      ],
    },
  ],
}

async function roundTrip() {
  const blob = await docToDocx(fixture)
  return docxToDoc(await blob.arrayBuffer())
}

describe('docxToDoc', () => {
  it('round trip keeps the heading', async () => {
    const json = await roundTrip()
    const h = json.content!.find((n) => n.type === 'heading')!
    expect(h.attrs?.level).toBe(1)
    expect(JSON.stringify(h)).toContain('見出し')
  })

  it('round trip keeps bold Japanese text', async () => {
    const bold = (await roundTrip()).content!
      .flatMap((n) => n.content ?? [])
      .find((n) => n.type === 'text' && n.text?.includes('太字の日本語'))!
    expect(bold.marks?.some((m) => m.type === 'bold')).toBe(true)
  })

  it('round trip keeps bullet items', async () => {
    const json = await roundTrip()
    const list = json.content!.find((n) => n.type === 'bulletList')!
    expect(list.content).toHaveLength(2)
    expect(JSON.stringify(list)).toContain('一つ目')
    expect(JSON.stringify(list)).toContain('二つ目')
  })

  it('round trip keeps table cell text', async () => {
    const json = await roundTrip()
    const table = json.content!.find((n) => n.type === 'table')!
    expect(table.content).toHaveLength(2)
    const s = JSON.stringify(table)
    for (const t of ['甲', '乙', '丙', '丁']) expect(s).toContain(t)
  })

  it('rejects an empty file with a clear message', async () => {
    await expect(docxToDoc(new ArrayBuffer(0))).rejects.toThrow(new ImportError('ファイルが空です'))
    await expect(docxToDoc(new ArrayBuffer(0))).rejects.toBeInstanceOf(ImportError)
  })

  it('rejects non-docx bytes with a clear message', async () => {
    const junk = new TextEncoder().encode('これはdocxではありません').buffer
    const err = await docxToDoc(junk).catch((e) => e)
    expect(err).toBeInstanceOf(ImportError)
    expect(err.message).toBe('docxとして読み込めません')
  })
})
