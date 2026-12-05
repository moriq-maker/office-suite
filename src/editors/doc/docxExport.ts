import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import type { JSONContent } from '@tiptap/core'

type Block = Paragraph | Table
type ImageType = 'png' | 'jpg' | 'gif' | 'bmp'

const FONT = { ascii: 'Calibri', hAnsi: 'Calibri', eastAsia: 'Yu Gothic' }
const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6]
const ALIGN: Record<string, (typeof AlignmentType)[keyof typeof AlignmentType]> = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
}
const MAX_IMAGE_WIDTH = 600

const isInline = (n: JSONContent) => n.type === 'text' || n.type === 'hardBreak'

function runs(nodes: JSONContent[] = [], extra: { font?: string } = {}): TextRun[] {
  return nodes.map((n) => {
    if (n.type === 'hardBreak') return new TextRun({ break: 1 })
    const marks = new Set((n.marks ?? []).map((m) => m.type))
    return new TextRun({
      text: n.text ?? '',
      bold: marks.has('bold') || undefined,
      italics: marks.has('italic') || undefined,
      underline: marks.has('underline') ? {} : undefined,
      strike: marks.has('strike') || undefined,
      font: extra.font ? { ascii: extra.font, hAnsi: extra.font, eastAsia: 'Yu Gothic' } : undefined,
    })
  })
}

function alignmentOf(n: JSONContent) {
  const a = n.attrs?.textAlign as string | undefined
  return a ? ALIGN[a] : undefined
}

function imageInfo(src: string): { type: ImageType; data: Uint8Array; width: number; height: number } | undefined {
  const m = /^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i.exec(src)
  if (!m) return undefined
  const type = (m[1].toLowerCase().replace('jpeg', 'jpg')) as ImageType
  const bin = atob(m[2])
  const data = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  let width = 400
  let height = 300
  if (type === 'png' && data.length > 24) {
    const dv = new DataView(data.buffer)
    width = dv.getUint32(16)
    height = dv.getUint32(20)
  } else if (type === 'jpg') {
    for (let i = 2; i + 9 < data.length; ) {
      if (data[i] !== 0xff) break
      const marker = data[i + 1]
      const len = (data[i + 2] << 8) | data[i + 3]
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        height = (data[i + 5] << 8) | data[i + 6]
        width = (data[i + 7] << 8) | data[i + 8]
        break
      }
      i += 2 + len
    }
  }
  if (!width || !height) {
    width = 400
    height = 300
  }
  if (width > MAX_IMAGE_WIDTH) {
    height = Math.round((height * MAX_IMAGE_WIDTH) / width)
    width = MAX_IMAGE_WIDTH
  }
  return { type, data, width, height }
}

function listBlocks(node: JSONContent, level: number): Block[] {
  const reference = node.type === 'orderedList' ? 'numbers' : 'bullets'
  return (node.content ?? []).flatMap((item) =>
    (item.content ?? []).flatMap((child): Block[] => {
      if (child.type === 'bulletList' || child.type === 'orderedList') return listBlocks(child, level + 1)
      if (child.type === 'paragraph') {
        return [new Paragraph({ children: runs(child.content), numbering: { reference, level: Math.min(level, 8) } })]
      }
      return blocks(child)
    }),
  )
}

function blocks(node: JSONContent): Block[] {
  switch (node.type) {
    case 'paragraph':
      return [new Paragraph({ children: runs(node.content), alignment: alignmentOf(node) })]
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 1), 1), 6)
      return [new Paragraph({ heading: HEADINGS[level - 1], children: runs(node.content), alignment: alignmentOf(node) })]
    }
    case 'bulletList':
    case 'orderedList':
      return listBlocks(node, 0)
    case 'table':
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: (node.content ?? []).map(
            (row) =>
              new TableRow({
                children: (row.content ?? []).map((cell) => {
                  const inner = (cell.content ?? []).flatMap(blocks)
                  return new TableCell({ children: inner.length ? inner : [new Paragraph({})] })
                }),
              }),
          ),
        }),
      ]
    case 'image': {
      const img = imageInfo(String(node.attrs?.src ?? ''))
      if (!img) return [new Paragraph({ children: [new TextRun('[画像: 形式未対応]')] })]
      return [
        new Paragraph({
          alignment: alignmentOf(node),
          children: [new ImageRun({ type: img.type, data: img.data, transformation: { width: img.width, height: img.height } })],
        }),
      ]
    }
    case 'codeBlock':
      return [new Paragraph({ children: runs(node.content, { font: 'Consolas' }) })]
    case 'horizontalRule':
      return [new Paragraph({ border: { bottom: { style: 'single', size: 6, color: '999999', space: 1 } } })]
    case 'blockquote':
      return (node.content ?? []).flatMap((c) =>
        c.type === 'paragraph' ? [new Paragraph({ indent: { left: 720 }, children: runs(c.content) })] : blocks(c),
      )
    default: {
      // Unknown node: never drop its text.
      const kids = node.content ?? []
      if (kids.length && kids.every(isInline)) return [new Paragraph({ children: runs(kids) })]
      return kids.flatMap(blocks)
    }
  }
}

function numberingLevels(format: (typeof LevelFormat)[keyof typeof LevelFormat], text: (i: number) => string) {
  return Array.from({ length: 9 }, (_, i) => ({
    level: i,
    format,
    text: text(i),
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } },
  }))
}

export async function docToDocx(json: JSONContent): Promise<Blob> {
  const children = (json.content ?? []).flatMap(blocks)
  if (children.length === 0) children.push(new Paragraph({}))
  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    numbering: {
      config: [
        { reference: 'bullets', levels: numberingLevels(LevelFormat.BULLET, () => '•') },
        { reference: 'numbers', levels: numberingLevels(LevelFormat.DECIMAL, (i) => `%${i + 1}.`) },
      ],
    },
    sections: [{ children }],
  })
  return Packer.toBlob(doc)
}
