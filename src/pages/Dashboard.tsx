import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from 'date-fns'
import { BookHeart, CalendarDays, CalendarPlus, CheckCircle2, Clock, Flame, ListChecks, NotebookPen, Plus, StickyNote, Target, Timer } from 'lucide-react'
import { Button, Card, CardTitle, Checkbox, EmptyState, Page, Ring, StatCard } from '../components/ui'
import { TaskRow } from '../components/TaskParts'
import { useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useSettings } from '../hooks/useSettings'
import { api } from '../lib/api'
import { db } from '../lib/data'
import { daysLeft, lastNDays, parseDt, relDay, startOfMonth, todayStr, ymd } from '../lib/dates'
import { habitDates } from '../lib/stats'
import { colorHex, emitChange, errMsg, hoursLabel, pct } from '../lib/utils'
import { startOfWeek } from 'date-fns'

function Clock_() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(t) }, [])
  return <div className="text-right"><div className="text-[26px] font-semibold tabular-nums leading-none">{format(now, 'h:mm:ss a')}</div><div className="mt-1 text-muted">{format(now, 'EEEE, MMMM d, yyyy')}</div></div>
}

export default function Dashboard() {
  const { rows: tasks } = useTable('tasks')
  const { rows: events } = useTable('events')
  const { rows: habitsAll } = useTable('habits')
  const { rows: logs } = useTable('habit_logs')
  const { rows: notes } = useTable('notes')
  const { rows: goals } = useTable('goals')
  const { rows: sessions } = useTable('study_sessions')
  const { settings, weekStart } = useSettings()
  const { go } = useNav()
  const toast = useToast()
  const [quick, setQuick] = useState('')

  const today = todayStr()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const habits = habitsAll.filter((h) => !h.archived)
  const dates = useMemo(() => habitDates(logs), [logs])

  const todays = tasks.filter((t) => !t.completed && t.due_date !== null && t.due_date <= today).concat(tasks.filter((t) => t.completed && t.due_date === today))
  const dueToday = tasks.filter((t) => t.due_date === today)
  const doneToday = dueToday.filter((t) => t.completed).length
  const pending = tasks.filter((t) => !t.completed).length
  const habitsDone = habits.filter((h) => dates.get(h.id)?.has(today)).length
  const ws = ymd(startOfWeek(new Date(), { weekStartsOn: weekStart }))
  const weekMin = sessions.filter((s) => s.date >= ws).reduce((a, s) => a + s.minutes, 0)

  const chart = lastNDays(7).map((d) => {
    const k = ymd(d)
    return {
      day: format(d, 'EEE'),
      Tasks: tasks.filter((t) => t.completed_at && format(new Date(t.completed_at), 'yyyy-MM-dd') === k).length,
      Habits: habits.filter((h) => dates.get(h.id)?.has(k)).length,
    }
  })

  const upcoming = events.filter((e) => parseDt(e.end_at) >= new Date()).slice(0, 5)
  const deadlines = [
    ...tasks.filter((t) => !t.completed && t.due_date && daysLeft(t.due_date) <= 14).map((t) => ({ key: 't' + t.id, title: t.title, date: t.due_date!, kind: 'task' as const })),
    ...goals.filter((g) => !g.completed && g.deadline && daysLeft(g.deadline) <= 30).map((g) => ({ key: 'g' + g.id, title: g.title, date: g.deadline!, kind: 'goal' as const })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)
  const recent = [...notes].sort((a, b) => (b.last_opened_at ?? b.updated_at).localeCompare(a.last_opened_at ?? a.updated_at)).slice(0, 4)

  const saveQuick = async () => {
    if (!quick.trim()) return
    try { await db.create('notes', { title: `Quick note · ${format(new Date(), 'MMM d, h:mm a')}`, content: quick.trim(), tags: 'quick' }); setQuick(''); toast('Saved to Notes') } catch (e) { toast(errMsg(e), 'error') }
  }
  const toggleHabit = async (id: number) => { try { await api.toggleHabit(id, today); emitChange() } catch (e) { toast(errMsg(e), 'error') } }

  return (
    <Page>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight">{greeting}{settings.userName ? `, ${settings.userName}` : ''}</h1>
          <p className="mt-0.5 text-muted">{dueToday.length === 0 ? 'Nothing due today. A good day to plan ahead.' : `You have ${dueToday.length - doneToday} task${dueToday.length - doneToday === 1 ? '' : 's'} left today.`}{!settings.userName && <> <button className="text-accent hover:underline" onClick={() => go('settings')}>Add your name</button></>}</p>
        </div>
        <Clock_ />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <Button variant="primary" icon={Plus} onClick={() => go('planner', 'new')}>New task</Button>
        <Button icon={NotebookPen} onClick={() => go('notes', 'new')}>New note</Button>
        <Button icon={CalendarPlus} onClick={() => go('calendar', 'new')}>New event</Button>
        <Button icon={BookHeart} onClick={() => go('journal', 'new')}>Journal entry</Button>
        <Button icon={Timer} onClick={() => go('study', 'new')}>Log study time</Button>
      </div>

      <div className="mb-5 grid grid-cols-4 gap-4">
        <StatCard icon={ListChecks} label="Today's tasks" value={`${doneToday} / ${dueToday.length}`} sub={`${pct(doneToday, dueToday.length)}% complete`} color="#0a84ff" />
        <StatCard icon={Clock} label="Pending tasks" value={pending} sub="across all dates" color="#ff9f0a" />
        <StatCard icon={Flame} label="Habits today" value={`${habitsDone} / ${habits.length}`} sub={habits.length ? `${pct(habitsDone, habits.length)}% complete` : 'No habits yet'} color="#30d158" />
        <StatCard icon={Timer} label="Study this week" value={hoursLabel(weekMin)} sub={`goal ${settings.weeklyStudyGoal}h`} color="#bf5af2" />
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-5">
        <div className="space-y-5">
          <Card>
            <CardTitle icon={CheckCircle2} action={<Button size="sm" variant="ghost" onClick={() => go('planner')}>View all</Button>}>Today's tasks</CardTitle>
            {todays.length === 0 ? <EmptyState compact icon={ListChecks} title="No tasks for today" text="Enjoy the free time, or add something to do." action={<Button size="sm" icon={Plus} onClick={() => go('planner', 'new')}>Add task</Button>} /> : <div className="-mx-2">{todays.slice(0, 6).map((t) => <TaskRow key={t.id} task={t} compact />)}{todays.length > 6 && <p className="px-3 pt-1 text-[12.5px] text-muted">+{todays.length - 6} more in the planner</p>}</div>}
          </Card>
          <Card>
            <CardTitle icon={Flame}>Weekly productivity</CardTitle>
            <div className="h-[210px]"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barGap={4}>
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                <Tooltip cursor={{ fill: 'rgb(var(--surface2))' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Tasks" name="Tasks completed" fill="rgb(var(--accent))" radius={[6, 6, 0, 0]} maxBarSize={22} />
                <Bar dataKey="Habits" name="Habits done" fill="rgb(var(--success))" radius={[6, 6, 0, 0]} maxBarSize={22} />
              </BarChart></ResponsiveContainer></div>
          </Card>
          <Card>
            <CardTitle icon={StickyNote}>Quick note</CardTitle>
            <textarea value={quick} onChange={(e) => setQuick(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void saveQuick() }} rows={3} placeholder="Jot something down… (Ctrl+Enter to save)" className="selectable w-full resize-none rounded-lg border border-line bg-surface2/50 px-3 py-2 outline-none placeholder:text-muted/70 focus:border-accent focus:ring-2 focus:ring-accent/25" />
            <div className="mt-2 flex justify-end"><Button variant="primary" size="sm" disabled={!quick.trim()} onClick={() => void saveQuick()}>Save to Notes</Button></div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardTitle icon={CalendarDays} action={<Button size="sm" variant="ghost" onClick={() => go('calendar')}>Calendar</Button>}>Upcoming events</CardTitle>
            {upcoming.length === 0 ? <p className="text-[13px] text-muted">No upcoming events.</p> : <ul className="space-y-2.5">{upcoming.map((e) => (
              <li key={e.id} className="flex items-center gap-3"><span className="h-9 w-1 shrink-0 rounded-full" style={{ background: colorHex(e.color) }} /><div className="min-w-0"><div className="truncate font-medium">{e.title}</div><div className="text-[12px] text-muted">{relDay(e.start_at.slice(0, 10))}{!e.all_day && ` · ${format(parseDt(e.start_at), 'h:mm a')}`}</div></div></li>))}</ul>}
          </Card>
          <Card>
            <CardTitle icon={Flame} action={<Button size="sm" variant="ghost" onClick={() => go('habits')}>Habits</Button>}>Habits today</CardTitle>
            {habits.length === 0 ? <p className="text-[13px] text-muted">No habits yet.</p> : (
              <div className="flex gap-4">
                <Ring value={pct(habitsDone, habits.length)} size={64} color="#30d158">{pct(habitsDone, habits.length)}%</Ring>
                <ul className="min-w-0 flex-1 space-y-1.5">{habits.slice(0, 5).map((h) => (
                  <li key={h.id} className="flex items-center gap-2"><Checkbox checked={!!dates.get(h.id)?.has(today)} onChange={() => void toggleHabit(h.id)} color={colorHex(h.color)} label={h.name} /><span className="truncate text-[13.5px]">{h.name}</span></li>))}</ul>
              </div>)}
          </Card>
          <Card>
            <CardTitle icon={Target}>Upcoming deadlines</CardTitle>
            {deadlines.length === 0 ? <p className="text-[13px] text-muted">No deadlines in the next two weeks.</p> : <ul className="space-y-2">{deadlines.map((d) => (
              <li key={d.key} className="flex items-center gap-2.5">{d.kind === 'goal' ? <Target size={15} className="shrink-0 text-purple-500" /> : <ListChecks size={15} className="shrink-0 text-accent" />}<span className="min-w-0 flex-1 truncate">{d.title}</span><span className={daysLeft(d.date) < 0 ? 'text-[12px] font-medium text-danger' : 'text-[12px] text-muted'}>{relDay(d.date)}</span></li>))}</ul>}
          </Card>
          <Card>
            <CardTitle icon={NotebookPen} action={<Button size="sm" variant="ghost" onClick={() => go('notes')}>Notes</Button>}>Recent notes</CardTitle>
            {recent.length === 0 ? <p className="text-[13px] text-muted">No notes yet.</p> : <ul className="space-y-1">{recent.map((n) => (
              <li key={n.id}><button onClick={() => go('notes')} className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-surface2/70"><div className="truncate font-medium">{n.title || 'Untitled note'}</div><div className="truncate text-[12px] text-muted">{n.content.replace(/[#*>`\-\[\]]/g, '').trim().slice(0, 60) || 'No additional text'}</div></button></li>))}</ul>}
          </Card>
        </div>
      </div>
    </Page>
  )
}

export { startOfMonth }
