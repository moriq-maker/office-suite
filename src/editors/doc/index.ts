import { ImportError, type EditorModule } from '../types'
import type { JSONContent } from '@tiptap/core'
import { DocEditor } from './DocEditor'
import { docToDocx } from './docxExport'

export const docModule: EditorModule = {
  kind: 'doc',
  label: '文書',
  extension: 'docx',
  emptyContent: () => ({ type: 'doc', content: [{ type: 'paragraph' }] }),
  Editor: DocEditor,
  exportFile: (record) => docToDocx(record.content as JSONContent),
  importFile: async () => {
    throw new ImportError('未対応')
  },
}
