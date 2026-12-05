import { describe, it, expect } from 'vitest'
import JSZip from 'jszip'
import type { JSONContent } from '@tiptap/core'
import { docToDocx } from './docxExport'

async function unzip(blob: Blob) {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer())
  const read = (f: string) => zip.file(f)!.async('string')
  return { doc: await read('word/document.xml'), styles: await read('word/styles.xml'), zip }
}

const text = (t: string, marks?: JSONContent['marks']): JSONContent => ({ type: 'text', text: t, marks })
const p = (...c: JSONContent[]): JSONContent => ({ type: 'paragraph', content: c })

const fixture: JSONContent = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [text('見出し')] },
    p(text('日本語', [{ type: 'bold' }]), text(' 普通')),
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
        { type: 'tableRow', content: [{ type: 'tableCell', content: [p(text('甲'))] }, { type: 'tableCell', content: [p(text('乙'))] }] },
        { type: 'tableRow', content: [{ type: 'tableCell', content: [p(text('丙'))] }, { type: 'tableCell', content: [p(text('丁'))] }] },
      ],
    },
  ],
}

describe('docToDocx', () => {
  it('exports heading, bold Japanese text, a bullet list and a table', async () => {
    const { doc } = await unzip(await docToDocx(fixture))
    expect(doc).toContain('見出し')
    expect(doc).toContain('Heading1')
    expect(doc).toMatch(/<w:b[ />]/)
    expect(doc).toContain('日本語')
    expect(doc).toContain('<w:numPr>')
    expect(doc).toContain('一つ目')
    expect(doc).toContain('<w:tbl>')
    for (const cell of ['甲', '乙', '丙', '丁']) expect(doc).toContain(cell)
  })

  it('sets an East Asian font so Japanese text does not render as tofu', async () => {
    const { doc, styles } = await unzip(await docToDocx(fixture))
    expect(doc + styles).toContain('w:eastAsia="Yu Gothic"')
  })

  it('exports an empty document without throwing', async () => {
    const blob = await docToDocx({ type: 'doc' })
    const { doc } = await unzip(blob)
    expect(doc).toContain('<w:body>')
  })

  it('keeps the text of node types it has no mapping for', async () => {
    const odd: JSONContent = {
      type: 'doc',
      content: [
        { type: 'codeBlock', content: [text('コード')] },
        { type: 'blockquote', content: [p(text('引用'))] },
        { type: 'somethingNew', content: [text('未知')] },
      ],
    }
    const { doc } = await unzip(await docToDocx(odd))
    for (const t of ['コード', '引用', '未知']) expect(doc).toContain(t)
  })

  it('embeds a data-URL image', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const { zip, doc } = await unzip(await docToDocx({ type: 'doc', content: [{ type: 'image', attrs: { src: png } }] }))
    expect(doc).toContain('<w:drawing>')
    expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/'))).toBe(true)
  })
})
