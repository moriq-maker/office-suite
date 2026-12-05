import type { FC } from 'react'
import type { DocKind, FileRecord } from '../store/fileStore'

export class ImportError extends Error {}

export interface EditorModule {
  kind: DocKind
  label: string
  extension: string
  emptyContent(): unknown
  Editor: FC<{
    record: FileRecord
    onChange(content: unknown): Promise<void>
    onDraft(content: unknown): void
  }>
  exportFile(record: FileRecord): Promise<Blob>
  importFile(file: File): Promise<unknown>
}
