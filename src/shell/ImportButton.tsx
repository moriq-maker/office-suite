import { useRef } from 'react'

export function ImportButton(props: { accept: string; onFile(file: File): void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button onClick={() => input.current?.click()}>ファイルを読み込む</button>
      <input
        ref={input}
        type="file"
        hidden
        accept={props.accept}
        aria-label="インポートするファイル"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) props.onFile(f)
          e.target.value = ''
        }}
      />
    </>
  )
}
