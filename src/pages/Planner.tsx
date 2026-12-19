import { useEffect, useMemo, useState } from 'react'
import { addDays, format, isWithinInterval } from 'date-fns'
import { CalendarCheck, CheckCircle2, ChevronLeft, ChevronRight, ListChecks, Plus } from 'lucide-react'
import type { Priority, Task } from '../../shared/types'
import { Button, Card, EmptyState, IconButton, Page, PageHeader, ProgressBar, SearchInput, Segmented, Select } from '../components/ui'
import { TaskModal, TaskRow } from '../components/TaskParts'
import { useConfirm, useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useSettings } from '../hooks/useSettings'
import { db } from '../lib/data'
import { parseYmd, todayStr, weekDays, ymd } from '../lib/dates'
import { cn, errMsg, pct } from '../lib/utils'

type View = 'list' | 'day' | 'week'

export default function Planner() {
  const { rows: tasks, loading } = useTable('tasks')
  const { weekStart } = useSettings()
  const { intent, clearIntent } = useNav()
  const confirm = useConfirm()
  const toast = useToast()
  const [view, setView] = useState<View>('list')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | 'pending' | 'done'>('all')
  const [priority, setPriority] = useState<'all' | Priority>('all')
  const [category, setCategory] = useState('all')
  const [cursor, setCursor] = useState(new Date())
  const [modal, setModal] = useState<{ task?: Task; date?: string } | null>(null)

  useEffect(() => { if (intent === 'new') { setModal({}); clearIntent() } }, [intent, clearIntent])

  const categories = useMemo(() => [...new Set(tasks.map((t) => t.category).filter(Boolean))].sort(), [tasks])
  const today = todayStr()

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return tasks.filter((t) =>
      (status === 'all' || (status === 'done') === t.completed) &&
      (priority === 'all' || t.priority === priority) &&
      (category === 'all' || t.category === category) &&
      (!s || t.title.toLowerCase().includes(s) || t.description.toLowerCase().includes(s) || t.category.toLowerCase().includes(s)))
  }, [tasks, q, status, priority, category])

  const days = useMemo(() => weekDays(cursor, weekStart), [cursor, weekStart])
  const inScope = useMemo(() => {
    if (view === 'list') return filtered
    if (view === 'day') return filtered.filter((t) => t.due_date === ymd(cursor))
    return filtered.filter((t) => t.due_date && isWithinInterval(parseYmd(t.due_date), { start: days[0], end: days[6] }))
  }, [filtered, view, cursor, days])
  const doneCount = inScope.filter((t) => t.completed).length

  const del = async (t: Task) => {
    if (!(await confirm({ title: 'Delete task?', message: `"${t.title}" will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return
    try { await db.remove('tasks', t.id); toast('Task deleted') } catch (e) { toast(errMsg(e), 'error') }
  }

  const rows = (list: Task[]) => list.map((t) => <TaskRow key={t.id} task={t} onEdit={(x) => setModal({ task: x })} onDelete={del} />)
  const group = (title: string, list: Task[], tone?: string) => list.length > 0 && (
    <section key={title} className="mb-4">
      <h3 className={cn('mb-1 px-3 text-[12px] font-semibold uppercase tracking-wide text-muted', tone)}>{title} <span className="ml-1 font-normal">{list.length}</span></h3>
      {rows(list)}
    </section>
  )

  const pending = filtered.filter((t) => !t.completed)
  const label = view === 'day' ? format(cursor, 'EEEE, MMMM d') : view === 'week' ? `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d, yyyy')}` : 'All tasks'

  return (
    <Page>
      <PageHeader title="Daily Planner" subtitle={`${tasks.filter((t) => !t.completed).length} pending · ${tasks.filter((t) => t.completed).length} completed`}
        actions={<Button variant="primary" icon={Plus} onClick={() => setModal({ date: view === 'list' ? undefined : ymd(cursor) })}>New task</Button>} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented<View> value={view} onChange={setView} options={[{ value: 'list', label: 'List' }, { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
        {view !== 'list' && (
          <div className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Previous" onClick={() => setCursor((c) => addDays(c, view === 'day' ? -1 : -7))} />
            <Button size="sm" variant="ghost" onClick={() => setCursor(new Date())}>Today</Button>
            <IconButton icon={ChevronRight} label="Next" onClick={() => setCursor((c) => addDays(c, view === 'day' ? 1 : 7))} />
            <span className="ml-1 font-semibold">{label}</span>
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search tasks" className="w-52" />
          <Select className="!w-auto !py-1.5" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status"><option value="all">All status</option><option value="pending">Pending</option><option value="done">Completed</option></Select>
          <Select className="!w-auto !py-1.5" value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)} aria-label="Priority"><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select>
          {categories.length > 0 && <Select className="!w-auto !py-1.5" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category"><option value="all">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</Select>}
        </div>
      </div>

      <Card className="mb-5 !p-4">
        <div className="mb-2 flex items-center justify-between text-[13px]">
          <span className="font-medium">{view === 'list' ? 'Overall progress' : view === 'day' ? 'Progress for this day' : 'Progress for this week'}</span>
          <span className="text-muted">{doneCount} of {inScope.length} done · {pct(doneCount, inScope.length)}%</span>
        </div>
        <ProgressBar value={pct(doneCount, inScope.length)} color="rgb(var(--success))" />
      </Card>

      {loading ? null : tasks.length === 0 ? (
        <Card><EmptyState icon={ListChecks} title="No tasks yet" text="Add your first task to start planning your day." action={<Button variant="primary" icon={Plus} onClick={() => setModal({})}>Add a task</Button>} /></Card>
      ) : view === 'list' ? (
        <Card className="!p-3">
          {filtered.length === 0 ? <EmptyState icon={CalendarCheck} title="No tasks match" text="Try changing the search or filters." compact /> : (
            <>
              {group('Overdue', pending.filter((t) => t.due_date && t.due_date < today), 'text-danger')}
              {group('Today', pending.filter((t) => t.due_date === today))}
              {group('Upcoming', pending.filter((t) => t.due_date && t.due_date > today))}
              {group('No date', pending.filter((t) => !t.due_date))}
              {group('Completed', filtered.filter((t) => t.completed))}
            </>
          )}
        </Card>
      ) : view === 'day' ? (
        <Card className="!p-3">
          {(() => {
            const ds = ymd(cursor)
            const overdue = ds === today ? pending.filter((t) => t.due_date && t.due_date < today) : []
            const list = inScope
            if (list.length === 0 && overdue.length === 0) return <EmptyState icon={CalendarCheck} title="Nothing planned for this day" action={<Button icon={Plus} onClick={() => setModal({ date: ds })}>Add a task</Button>} compact />
            return <>{group('Overdue', overdue, 'text-danger')}{group('Due this day', list.filter((t) => !t.completed))}{group('Completed', list.filter((t) => t.completed))}</>
          })()}
        </Card>
      ) : (
        <div className="grid grid-cols-7 gap-2.5">
          {days.map((d) => {
            const ds = ymd(d)
            const list = filtered.filter((t) => t.due_date === ds)
            return (
              <Card key={ds} className={cn('flex min-h-[260px] flex-col !p-3', ds === today && 'ring-2 ring-accent/40')}>
                <div className="mb-2 flex items-center justify-between">
                  <div><div className="text-[11px] font-semibold uppercase text-muted">{format(d, 'EEE')}</div><div className={cn('text-lg font-bold leading-none', ds === today && 'text-accent')}>{format(d, 'd')}</div></div>
                  <IconButton icon={Plus} label={`Add task on ${format(d, 'MMM d')}`} size={15} onClick={() => setModal({ date: ds })} />
                </div>
                <div className="-mx-1 flex-1 space-y-0.5 overflow-y-auto">
                  {list.map((t) => <TaskRow key={t.id} task={t} compact onEdit={(x) => setModal({ task: x })} />)}
                  {list.length === 0 && <p className="px-2 pt-2 text-[12px] text-muted/70">No tasks</p>}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tasks.length > 0 && view === 'list' && filtered.length > 0 && pending.length === 0 && status !== 'done' && (
        <p className="mt-4 flex items-center justify-center gap-2 text-[13px] text-muted"><CheckCircle2 size={15} className="text-success" />All caught up!</p>
      )}

      {modal && <TaskModal task={modal.task} defaultDate={modal.date} categories={categories} onClose={() => setModal(null)} />}
    </Page>
  )
}
