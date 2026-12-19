import { Sparkles } from 'lucide-react'
import { NavProvider, useNav } from './hooks/useNav'
import { SettingsProvider, useSettings } from './hooks/useSettings'
import { FeedbackProvider } from './components/Feedback'
import { Sidebar } from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Planner from './pages/Planner'
import Notes from './pages/Notes'
import CalendarPage from './pages/CalendarPage'
import Habits from './pages/Habits'
import Goals from './pages/Goals'
import Study from './pages/Study'
import Journal from './pages/Journal'
import SettingsPage from './pages/SettingsPage'

function Shell() {
  const { page } = useNav()
  const { ready } = useSettings()
  const View = { dashboard: Dashboard, planner: Planner, notes: Notes, calendar: CalendarPage, habits: Habits, goals: Goals, study: Study, journal: Journal, settings: SettingsPage }[page]
  return (
    <div className="flex h-full flex-col bg-bg">
      <header className="drag flex h-9 shrink-0 items-center gap-2 pl-4 text-[13px] font-semibold">
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-accent text-white"><Sparkles size={12} /></span>MySpace
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-hidden">{ready && <div key={page} className="anim-page h-full"><View /></div>}</main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <SettingsProvider><NavProvider><FeedbackProvider><Shell /></FeedbackProvider></NavProvider></SettingsProvider>
  )
}
