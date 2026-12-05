import { Editor, type JSONContent } from '@tiptap/core'
import mammoth from 'mammoth'
import { ImportError } from '../types'
import { docExtensions } from './extensions'

export async function docxToDoc(buf: ArrayBuffer): Promise<JSONContent> {
  if (buf.byteLength === 0) throw new ImportError('ファイルが空です')
  let html: string
  try {
    // mammoth inlines images as base64 data URLs by default
    html = (await mammoth.convertToHtml({ arrayBuffer: buf })).value
  } catch {
    throw new ImportError('docxとして読み込めません')
  }
  // Parse the HTML with the same schema the editor uses, via a throwaway headless editor.
  const editor = new Editor({ extensions: docExtensions, content: html })
  try {
    return editor.getJSON()
  } finally {
    editor.destroy()
  }
}
