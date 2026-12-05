import { ImportError, type EditorModule } from '../types'
import { DocEditor } from './DocEditor'

export const docModule: EditorModule = {
  kind: 'doc',
  label: '文書',
  extension: 'docx',
  emptyContent: () => ({ type: 'doc', content: [{ type: 'paragraph' }] }),
  Editor: DocEditor,
  exportFile: async () => {
    throw new ImportError('未対応')
  },
  importFile: async () => {
    throw new ImportError('未対応')
  },
}
