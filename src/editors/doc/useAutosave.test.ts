import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAutosave } from './useAutosave'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useAutosave', () => {
  it('collapses rapid schedules into one save of the last content', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useAutosave({ save, delayMs: 500 }))
    act(() => {
      result.current.schedule('a')
      result.current.schedule('b')
      result.current.schedule('c')
    })
    expect(save).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(500) })
    expect(save).toHaveBeenCalledTimes(1)
    expect(save).toHaveBeenCalledWith('c')
    expect(result.current.status).toBe('saved')
  })

  it('flush saves immediately and resolves after the save', async () => {
    let done = false
    const save = vi.fn(async () => { await Promise.resolve(); done = true })
    const { result } = renderHook(() => useAutosave({ save, delayMs: 5000 }))
    act(() => result.current.schedule('x'))
    await act(async () => { await result.current.flush() })
    expect(done).toBe(true)
    expect(save).toHaveBeenCalledWith('x')
  })

  it('a rejected save sets error status with a Japanese message, and the next schedule retries', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined)
    const { result } = renderHook(() => useAutosave({ save, delayMs: 100 }))
    act(() => result.current.schedule('v1'))
    await act(async () => { await vi.advanceTimersByTimeAsync(100) })
    expect(result.current.status).toBe('error')
    expect(result.current.errorMessage).toMatch(/保存/)
    act(() => result.current.schedule('v2'))
    await act(async () => { await vi.advanceTimersByTimeAsync(100) })
    expect(save).toHaveBeenCalledTimes(2)
    expect(save).toHaveBeenLastCalledWith('v2')
    expect(result.current.status).toBe('saved')
  })

  it('pagehide flushes pending content', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useAutosave({ save, delayMs: 5000 }))
    act(() => result.current.schedule('p'))
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(save).toHaveBeenCalledWith('p')
  })

  it('visibilitychange to hidden flushes pending content', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useAutosave({ save, delayMs: 5000 }))
    act(() => result.current.schedule('h'))
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    expect(save).toHaveBeenCalledWith('h')
  })

  it('unmounting flushes pending content (closing a tab must not lose edits)', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    const { result, unmount } = renderHook(() => useAutosave({ save, delayMs: 5000 }))
    act(() => result.current.schedule('u'))
    unmount()
    await vi.advanceTimersByTimeAsync(0)
    expect(save).toHaveBeenCalledWith('u')
  })

  it('schedule synchronously reports a draft and marks the status as saving', () => {
    const onDraft = vi.fn()
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useAutosave({ save, onDraft, delayMs: 5000 }))
    act(() => result.current.schedule('d1'))
    expect(onDraft).toHaveBeenCalledWith('d1')
    expect(result.current.status).toBe('saving')
  })
})
