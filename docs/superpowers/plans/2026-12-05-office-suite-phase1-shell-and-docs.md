# Office Suite Phase 1 (Shell + Document Editor) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free, static web app with a file list + tabs shell and a working document (Word-like) editor that saves in the browser and imports/exports `.docx`.

**Architecture:** Vite + React + TypeScript static app. A `FileStore` (IndexedDB) holds all files. The shell talks to editors only through an `EditorModule` interface, so the sheet and slide editors (later plans) plug in without touching the shell.

**Tech Stack:** Vite, React, TypeScript, Vitest + jsdom + fake-indexeddb, `idb-keyval`, Tiptap (core, MIT), `mammoth` (docx → HTML), `docx` (JSON → docx).

**Spec:** `/home/user/docs/superpowers/specs/2026-12-05-office-suite-design.md`

**Project root:** `/home/user/office-suite` (new; `git init` in Task 1). All paths below are relative to it.

## Global Constraints

- Every dependency must be free for personal use (MIT / Apache-2.0 / BSD). Before adding any package, check its license file; if it needs a paid/Pro tier for the feature used, stop and pick another. (Tiptap Pro packages, Univer Pro packages are forbidden.)
- No server, no paid service. Storage is browser IndexedDB only.
- No Microsoft names, logos or code in UI or source. UI labels: 「文書」「表」「スライド」.
- UI language: Japanese.
- Must work in desktop and phone browsers (375px width minimum).
- Scope: basic features only. Not required: macros, pivot, animations, collaboration.

## Review Focus

- Japanese text (見出し, 太字, 表内の日本語) survives docx export → import, with an East Asian font set so Word-compatible readers don't show tofu.
- Importing an empty, non-docx, or corrupt file shows a clear Japanese error and creates no file.
- Typing then closing/reloading the tab immediately must not lose the last edits (flush on `pagehide`/`visibilitychange`).
- Storage quota exceeded (e.g. many large images) shows a visible error and keeps the previously saved content.
- At 375px width the toolbar is fully reachable (wraps or scrolls) and the page has no horizontal overflow.

---

### Task 1: Scaffold, tooling and license gate

**Files:**
- Create: project via Vite `react-ts` template at `/home/user/office-suite`; `vitest.config.ts`; `docs/LICENSES.md`
- Test: `src/smoke.test.ts`

**Interfaces:**
- Produces: `npm test` (Vitest, jsdom, fake-indexeddb set up in `src/test/setup.ts`), `npm run build` → `dist/`.

- [ ] **Step 1: Scaffold** the Vite React-TS app, `git init`, install `vitest jsdom fake-indexeddb @testing-library/react idb-keyval @tiptap/core @tiptap/react @tiptap/starter-kit mammoth docx`.
- [ ] **Step 2: Write `docs/LICENSES.md`** listing each runtime dependency with its license as read from its `package.json`/LICENSE. Any non-MIT/Apache/BSD license or Pro-gated feature: stop and replace the package.
- [ ] **Step 3: Write failing test** `src/smoke.test.ts`: `it('runs in jsdom with indexedDB', () => { expect(typeof indexedDB.open).toBe('function') })`; run `npx vitest run` → FAIL until setup file wired; wire `setupFiles: ['src/test/setup.ts']` importing `fake-indexeddb/auto`; run → PASS.
- [ ] **Step 4: Verify** `npm run build` succeeds.
- [ ] **Step 5: Commit** `chore: scaffold app, tests, license check`.

### Task 2: FileStore (IndexedDB)

**Files:**
- Create: `src/store/fileStore.ts`
- Test: `src/store/fileStore.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type DocKind = 'doc' | 'sheet' | 'slide'
  export interface FileRecord { id: string; kind: DocKind; name: string; content: unknown; updatedAt: number }
  export class StorageError extends Error {}
  export interface FileStore {
    list(): Promise<FileRecord[]>            // newest updatedAt first
    get(id: string): Promise<FileRecord | undefined>
    create(kind: DocKind, name: string, content: unknown): Promise<FileRecord>
    save(rec: FileRecord): Promise<void>     // sets updatedAt = Date.now(); throws StorageError on quota/any write failure, leaving the stored record untouched
    remove(id: string): Promise<void>
  }
  export function createFileStore(): FileStore
  ```

- [ ] **Step 1: Write failing tests**: create→get returns same content; list orders newest first; save updates `updatedAt` and content; remove makes `get` return `undefined`; with `idb-keyval`'s `set` mocked to throw a `QuotaExceededError`, `save` rejects with `StorageError` and `get` still returns the old content.
- [ ] **Step 2: Run** `npx vitest run src/store` → FAIL.
- [ ] **Step 3: Implement** `createFileStore` using `idb-keyval` (one key per file `file:<id>`, ids via `crypto.randomUUID()`); wrap write errors in `StorageError`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: IndexedDB file store`.

### Task 3: Shell (file list, tabs, new/delete) and editor registry

**Files:**
- Create: `src/editors/types.ts`, `src/shell/Shell.tsx`, `src/shell/FileList.tsx`, `src/shell/Tabs.tsx`, `src/shell/shell.css`, `src/App.tsx` (modify)
- Test: `src/shell/Shell.test.tsx`

**Interfaces:**
- Consumes: `FileStore`, `FileRecord`, `DocKind` (Task 2).
- Produces:
  ```ts
  export interface EditorModule {
    kind: DocKind
    label: string                 // 「文書」
    extension: string             // 'docx'
    emptyContent(): unknown
    Editor: React.FC<{ record: FileRecord; onChange(content: unknown): void }>
    exportFile(record: FileRecord): Promise<Blob>
    importFile(file: File): Promise<unknown>   // rejects with ImportError(message in Japanese)
  }
  export class ImportError extends Error {}
  export const editors: Record<DocKind, EditorModule | undefined>   // sheet/slide undefined for now
  export function Shell(props: { store: FileStore; editors: EditorModule[] }): JSX.Element
  ```

- [ ] **Step 1: Write failing tests** (Testing Library, in-memory fake store): clicking 「新規 文書」 adds a file to the list and opens a tab; opening two files shows two tabs and clicking a tab switches the active editor; closing a tab keeps the file in the list; deleting a file (after confirm) removes list entry and tab; kinds with no registered editor don't show a 「新規」 button.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the components. Layout: left file list, top tab bar, main editor area; on ≤640px width the file list collapses behind a 「ファイル」 button. Editors are looked up by `record.kind`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: shell with file list, tabs, editor registry`.

### Task 4: Document editor with autosave

**Files:**
- Create: `src/editors/doc/DocEditor.tsx`, `src/editors/doc/Toolbar.tsx`, `src/editors/doc/extensions.ts`, `src/editors/doc/useAutosave.ts`
- Test: `src/editors/doc/DocEditor.test.tsx`, `src/editors/doc/useAutosave.test.ts`

**Interfaces:**
- Consumes: `EditorModule`, `FileStore.save`, `StorageError`.
- Produces:
  ```ts
  export const docExtensions: Extension[]            // StarterKit + Underline + Table(+Row/Header/Cell) + Image + TextAlign; all MIT core packages only
  export function useAutosave(opts: { save(content: unknown): Promise<void>; delayMs?: number }): {
    schedule(content: unknown): void
    flush(): Promise<void>
    status: 'saved' | 'saving' | 'error'
    errorMessage?: string
  }
  ```
  Toolbar actions: 太字, 斜体, 下線, 見出し1–3, 箇条書き, 番号付き, 表の挿入(3×3), 画像挿入(file picker → data URL), 左/中央/右揃え, 印刷.

- [ ] **Step 1: Write failing tests** for `useAutosave`: three `schedule` calls within `delayMs` produce one `save` with the last content; `flush()` saves immediately and resolves after save; a rejected save sets `status:'error'` with a Japanese `errorMessage`, and the next `schedule` retries; `pagehide` and `visibilitychange→hidden` events call `flush`. For `DocEditor`: typing text calls `onChange`; clicking 「太字」 wraps the selection in bold; 「表」 inserts a 3×3 table; the status label shows 「保存済み」 / 「保存エラー: …」.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** hook (debounce default 800ms, listeners removed on unmount) and editor (Tiptap `useEditor`, JSON content, toolbar wraps on narrow screens via `flex-wrap`). Register in `src/editors/index.ts` as the `doc` `EditorModule` with `exportFile`/`importFile` stubbed to reject `ImportError('未対応')` until Tasks 5–6.
- [ ] **Step 4: Run** → PASS. Manually `npm run dev` and confirm: type, reload page, content persists.
- [ ] **Step 5: Commit** `feat: document editor with autosave`.

### Task 5: DOCX export

**Files:**
- Create: `src/editors/doc/docxExport.ts`
- Test: `src/editors/doc/docxExport.test.ts`

**Interfaces:**
- Consumes: Tiptap `JSONContent`.
- Produces: `export async function docToDocx(json: JSONContent): Promise<Blob>`; wired into the doc module's `exportFile` and a toolbar/menu 「書き出し (.docx)」 that downloads `<name>.docx`.

- [ ] **Step 1: Write failing tests**: export of `{heading 見出し, paragraph with bold 日本語, bulletList 2 items, table 2×2}` yields a Blob that unzips (`jszip`, already a dependency of `docx`) to `word/document.xml` containing `見出し`, `<w:b`, a list numbering reference, and `<w:tbl>`; the run fonts include `w:eastAsia` set to `Yu Gothic` (Review Focus: Japanese); empty document exports without throwing; a node type with no mapping is exported as plain text rather than dropped.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `docToDocx` by walking `JSONContent` into `docx` `Paragraph/Table/ImageRun` objects, default run font `{ ascii: 'Calibri', eastAsia: 'Yu Gothic' }`; data-URL images decoded to bytes.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: export documents to docx`.

### Task 6: DOCX import

**Files:**
- Create: `src/editors/doc/docxImport.ts`, `src/shell/ImportButton.tsx`
- Test: `src/editors/doc/docxImport.test.ts`

**Interfaces:**
- Consumes: `docToDocx` (Task 5, for round-trip fixtures), `docExtensions`, `ImportError`.
- Produces: `export async function docxToDoc(buf: ArrayBuffer): Promise<JSONContent>` (mammoth → HTML → `generateJSON(html, docExtensions)`); shell button 「ファイルを読み込む」 accepting `.docx` that creates a new file named after the uploaded file.

- [ ] **Step 1: Write failing tests**: round trip `docxToDoc(await (await docToDocx(fixture)).arrayBuffer())` keeps heading text, bold mark, bullet items, and table cell text, including Japanese strings; an empty `ArrayBuffer` rejects with `ImportError` 「ファイルが空です」; random bytes (not a zip) reject with `ImportError` 「docxとして読み込めません」; in the shell, a failed import shows that message and the file list length is unchanged.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** with mammoth's `convertToHtml({ arrayBuffer })` (embed images as data URLs); catch all errors → `ImportError`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: import docx files`.

### Task 7: Print/PDF, phone layout, storage error UX

**Files:**
- Create: `src/editors/doc/print.css`; modify `src/shell/shell.css`, `src/editors/doc/Toolbar.tsx`
- Test: `e2e/phone.spec.ts` (Playwright, pre-installed Chromium), `src/editors/doc/DocEditor.test.tsx` (add)

**Interfaces:**
- Consumes: `useAutosave` status, `window.print`.

- [ ] **Step 1: Write failing tests**: Playwright at viewport 375×667 loads the app, creates a 文書, and asserts `document.documentElement.scrollWidth <= 375`, every toolbar button's bounding box is inside the viewport (after wrap/scroll), and typing works; unit test: when the store's `save` throws `StorageError`, the editor shows 「容量不足のため保存できません」 and the in-editor content is still present.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `@media print` CSS that hides shell chrome and toolbar so 「印刷」 → browser 「PDFとして保存」 yields only the document; responsive fixes.
- [ ] **Step 4: Run** unit + `npx playwright test --trace off` → PASS.
- [ ] **Step 5: Commit** `feat: print, phone layout, storage error UX`.

### Task 8: Static build and free hosting readiness

**Files:**
- Modify: `vite.config.ts` (`base: './'`), `README.md`

- [ ] **Step 1: Verify** `npm run build && npx vite preview` serves the built app and the Task 7 e2e passes against it.
- [ ] **Step 2: Write `README.md`**: how to run, build, and that `dist/` can be hosted on any free static host. Do not deploy; ask the user which host they want.
- [ ] **Step 3: Commit** `docs: build and hosting notes`.

---

## Later plans (not in this plan)

- Phase 2: 表 (spreadsheet) editor — pick a free-licensed grid/engine, formulas, charts, xlsx via SheetJS CE.
- Phase 3: スライド editor — own canvas editor, pptx export via PptxGenJS, limited pptx import.
Both register through `EditorModule` and need no shell changes.
