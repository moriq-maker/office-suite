import { useCallback, useEffect, useRef, useState } from 'react'
import { StorageError } from '../../store/fileStore'

export type SaveStatus = 'saved' | 'saving' | 'error'

export function useAutosave(opts: {
  save(content: unknown): Promise<void>
  onDraft?(content: unknown): void
  delayMs?: number
}) {
  const { delayMs = 800 } = opts
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [errorMessage, setErrorMessage] = useState<string | undefined>()
  const saveRef = useRef(opts.save)
  saveRef.current = opts.save
  const draftRef = useRef(opts.onDraft)
  draftRef.current = opts.onDraft
  const pending = useRef<{ content: unknown } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const chain = useRef<Promise<void>>(Promise.resolve())

  const flush = useCallback((): Promise<void> => {
    clearTimeout(timer.current)
    chain.current = chain.current.then(async () => {
      const p = pending.current
      if (!p) return
      pending.current = null
      setStatus('saving')
      try {
        await saveRef.current(p.content)
        setStatus(pending.current ? 'saving' : 'saved')
        setErrorMessage(undefined)
      } catch (e) {
        // keep the content so a later flush (e.g. pagehide) retries it, unless newer content arrived
        pending.current ??= p
        setStatus('error')
        setErrorMessage(e instanceof StorageError && e.quota ? '容量不足のため保存できません' : '保存できませんでした')
      }
    })
    return chain.current
  }, [])

  const schedule = useCallback(
    (content: unknown) => {
      pending.current = { content }
      draftRef.current?.(content)
      setStatus('saving')
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void flush(), delayMs)
    },
    [delayMs, flush],
  )

  useEffect(() => {
    const onHide = () => void flush()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVisibility)
      void flush()
    }
  }, [flush])

  return { schedule, flush, status, errorMessage }
}
