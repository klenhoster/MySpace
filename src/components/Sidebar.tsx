import { BookHeart, CalendarDays, Flame, LayoutDashboard, ListChecks, Moon, NotebookText, Settings as Cog, ShieldCheck, Sun, Target, type LucideIcon } from 'lucide-react'
import { useNav, type Page } from '../hooks/useNav'
import { useSettings } from '../hooks/useSettings'
import { cn } from '../lib/utils'

const MAIN: { page: Page; label: string; icon: LucideIcon }[] = [
  { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { page: 'planner', label: 'Daily Planner', icon: ListChecks },
  { page: 'notes', label: 'Notes', icon: NotebookText },
  { page: 'calendar', label: 'Calendar', icon: CalendarDays },
  { page: 'habits', label: 'Habits', icon: Flame },
  { page: 'goals', label: 'Goals', icon: Target },
  { page: 'study', label: 'Cyber Study', icon: ShieldCheck },
  { page: 'journal', label: 'Journal', icon: BookHeart },
]

export function Sidebar() {
  const { page, go } = useNav()
  const { dark, set } = useSettings()
  const item = (p: Page, label: string, Icon: LucideIcon) => (
    <button key={p} onClick={() => go(p)} aria-current={page === p ? 'page' : undefined}
      className={cn('group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[14px] font-medium transition', page === p ? 'bg-accent/12 text-accent' : 'text-ink/80 hover:bg-ink/5')}>
      <Icon size={18} strokeWidth={page === p ? 2.4 : 2} />{label}
    </button>
  )
  return (
    <nav className="flex w-[216px] shrink-0 flex-col gap-0.5 border-r border-line/70 bg-surface/60 px-3 pb-3 pt-2" aria-label="Main">
      {MAIN.map((m) => item(m.page, m.label, m.icon))}
      <div className="mt-auto flex flex-col gap-0.5 border-t border-line/70 pt-3">
        {item('settings', 'Settings', Cog)}
        <button onClick={() => void set('theme', dark ? 'light' : 'dark')} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[14px] font-medium text-ink/80 transition hover:bg-ink/5">
          {dark ? <Sun size={18} /> : <Moon size={18} />}{dark ? 'Light mode' : 'Dark mode'}
        </button>
      </div>
    </nav>
  )
}
