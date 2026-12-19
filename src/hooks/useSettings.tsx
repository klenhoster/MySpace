import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Settings } from '../../shared/types'
import { api } from '../lib/api'
import type { WeekStart } from '../lib/dates'

const DEFAULTS: Settings = { theme: 'system', userName: '', weekStart: '1', weeklyStudyGoal: '10' }
interface Ctx { settings: Settings; ready: boolean; set: <K extends keyof Settings>(k: K, v: Settings[K]) => Promise<void>; weekStart: WeekStart; dark: boolean }
const C = createContext<Ctx | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [ready, setReady] = useState(false)
  const [sysDark, setSysDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => { api.getSettings().then((s) => { setSettings(s); setReady(true) }).catch(() => setReady(true)) }, [])
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const h = (e: MediaQueryListEvent) => setSysDark(e.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])

  const dark = settings.theme === 'dark' || (settings.theme === 'system' && sysDark)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    void api.setTitleBarTheme(dark).catch(() => undefined)
  }, [dark])

  const set = useCallback(async <K extends keyof Settings>(k: K, v: Settings[K]) => {
    const next = await api.setSetting(k, v)
    setSettings(next)
  }, [])

  const value = useMemo(() => ({ settings, ready, set, weekStart: Number(settings.weekStart) as WeekStart, dark }), [settings, ready, set, dark])
  return <C.Provider value={value}>{children}</C.Provider>
}

export function useSettings(): Ctx {
  const v = useContext(C)
  if (!v) throw new Error('useSettings outside provider')
  return v
}
