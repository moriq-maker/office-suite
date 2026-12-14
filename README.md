# オールインワン・オフィス(個人用)

文書(Word相当)・表計算・スライドを1つの画面で使う、無料の個人用Webアプリ。サーバー不要で、データはブラウザ内(IndexedDB)に保存されます。

## 現在できること(フェーズ1: 文書)

- ファイル一覧とタブ、新規作成・削除
- 文書エディタ: 太字/斜体/下線、見出し、箇条書き、番号付き、表、画像、文字揃え
- 自動保存(タブを閉じる・リロード直後でも直前の編集を保持)
- `.docx` の読み込み・書き出し(基本的な書式のみ。複雑なファイルは崩れることがあります)
- 印刷 → ブラウザの「PDFとして保存」でPDF出力
- スマホ幅(375px)対応

表計算・スライドはこれから(別計画)。

## 技術構成

| 区分 | 技術 |
|---|---|
| UI | React / TypeScript / Vite |
| 文書エディタ | Tiptap |
| `.docx` の読み込み・書き出し | mammoth(読み込み)/ docx(書き出し) |
| 保存 | IndexedDB(idb-keyval) |
| テスト | Vitest + Testing Library(単体)/ Vitest + Playwright(実ブラウザ) |
| 静的解析 | oxlint |

## 使い方

```bash
npm install
npm run dev        # 開発サーバー
npm test           # 単体テスト
npm run test:e2e   # ビルドして実ブラウザ(Chromium)で確認
npm run lint       # 静的解析
npm run build      # dist/ を生成
```

## ディレクトリ構成

```text
src/
├── shell/        ファイル一覧・タブなどの外枠
├── editors/      エディタ本体(現在は doc = 文書)
│   └── doc/      Tiptap の設定、.docx の入出力、自動保存、印刷用CSS
└── store/        ファイルの保存(IndexedDB)
e2e/              実ブラウザでの確認(スマホ幅など)
docs/             設計書・実装計画・ライセンス一覧
```

## 公開(無料)

`npm run build` で出来る `dist/` は静的ファイルだけなので、無料の静的ホスティング(GitHub Pages、Vercel、Netlify、Cloudflare Pages など)にそのまま置けます。`base: './'` なのでサブパスでも動きます。

データは各端末のブラウザ内にだけ保存されます。端末間の同期はありません(バックアップは `.docx` で書き出してください)。

## ライセンス

使っている部品は MIT / Apache-2.0 / BSD のみ。一覧は `docs/LICENSES.md`。
