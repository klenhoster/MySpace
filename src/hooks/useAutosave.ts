import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'saved' | 'saving' | 'dirty' | 'error'

/**
 * Debounced autosave. Call `touch(data)` on every edit. `flush()` saves immediately (use before switching items).
 * Pending edits are also saved when the component unmounts or the window closes.
 */
export function useAutosave<T>(save: (data: T) => Promise<void>, delay = 700) {
  const pending = useRef<T | null>(null)
  const timer = useRef<number | null>(null)
  const saveRef = useRef(save)
  saveRef.current = save
  const [state, setState] = useState<SaveState>('saved')

  const run = useCallback(async () => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null }
    const data = pending.current
    if (data === null) return
    pending.current = null
    setState('saving')
    try { await saveRef.current(data); setState(pending.current === null ? 'saved' : 'dirty') } catch { setState('error') }
  }, [])

  const touch = useCallback((data: T) => {
    pending.current = data
    setState('dirty')
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { void run() }, delay)
  }, [delay, run])

  const reset = useCallback(() => { pending.current = null; if (timer.current) window.clearTimeout(timer.current); setState('saved') }, [])

  useEffect(() => {
    const h = () => { void run() }
    window.addEventListener('beforeunload', h)
    return () => { window.removeEventListener('beforeunload', h); void run() }
  }, [run])

  return { touch, flush: run, reset, state }
}
