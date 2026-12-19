import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export const PAGES = ['dashboard', 'planner', 'notes', 'calendar', 'habits', 'goals', 'study', 'journal', 'settings'] as const
export type Page = (typeof PAGES)[number]
export type Intent = 'new' | 'quick' | null

interface Nav { page: Page; go: (p: Page, intent?: Intent) => void; intent: Intent; clearIntent: () => void }
const Ctx = createContext<Nav | null>(null)

const readHash = (): Page => {
  const h = window.location.hash.replace(/^#\/?/, '') as Page
  return PAGES.includes(h) ? h : 'dashboard'
}

export function NavProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<Page>(readHash)
  const [intent, setIntent] = useState<Intent>(null)
  useEffect(() => {
    const h = () => setPage(readHash())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  const go = useCallback((p: Page, i: Intent = null) => { setIntent(i); window.location.hash = `#/${p}`; setPage(p) }, [])
  const clearIntent = useCallback(() => setIntent(null), [])
  const value = useMemo(() => ({ page, go, intent, clearIntent }), [page, go, intent, clearIntent])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useNav(): Nav {
  const v = useContext(Ctx)
  if (!v) throw new Error('useNav outside NavProvider')
  return v
}
