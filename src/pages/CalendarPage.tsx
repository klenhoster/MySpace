import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, addMonths, endOfDay, format, isSameMonth, startOfDay } from 'date-fns'
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, Plus } from 'lucide-react'
import type { EventItem, Task } from '../../shared/types'
import { Button, Card, IconButton, Segmented } from '../components/ui'
import { EventModal } from '../components/EventModal'
import { TaskModal } from '../components/TaskParts'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useSettings } from '../hooks/useSettings'
import { db } from '../lib/data'
import { monthGrid, parseDt, parseYmd, sameDay, todayStr, weekDays, ymd } from '../lib/dates'
import { cn, colorHex } from '../lib/utils'

type View = 'month' | 'week' | 'day'
const HOUR = 52

function onDay(e: EventItem, d: Date): boolean { const k = ymd(d); return e.start_at.slice(0, 10) <= k && e.end_at.slice(0, 10) >= k }
const timeLabel = (e: EventItem) => (e.all_day ? 'All day' : format(parseDt(e.start_at), 'h:mm a'))

function layoutDay(evs: EventItem[], day: Date) {
  const ds = startOfDay(day).getTime(), de = endOfDay(day).getTime() + 1
  const items = evs.filter((e) => !e.all_day && onDay(e, day)).map((e) => {
    const s = Math.max(parseDt(e.start_at).getTime(), ds)
    const t = Math.max(Math.min(parseDt(e.end_at).getTime(), de), s + 30 * 60000)
    return { e, s, t, lane: 0, lanes: 1 }
  }).sort((a, b) => a.s - b.s)
  const out: typeof items = []
  let cluster: typeof items = [], end = 0
  const flush = () => {
    const ends: number[] = []
    for (const it of cluster) { let l = ends.findIndex((x) => x <= it.s); if (l === -1) { l = ends.length; ends.push(it.t) } else ends[l] = it.t; it.lane = l }
    cluster.forEach((it) => out.push({ ...it, lanes: ends.length })); cluster = []
  }
  for (const it of items) { if (cluster.length && it.s >= end) flush(); cluster.push(it); end = Math.max(end, it.t) }
  flush()
  return { out, ds }
}

export default function CalendarPage() {
  const { rows: events } = useTable('events')
  const { rows: tasks } = useTable('tasks')
  const { weekStart } = useSettings()
  const { intent, clearIntent } = useNav()
  const [view, setView] = useState<View>('month')
  const [cursor, setCursor] = useState(new Date())
  const [selected, setSelected] = useState(new Date())
  const [evModal, setEvModal] = useState<{ event?: EventItem; start?: Date } | null>(null)
  const [taskModal, setTaskModal] = useState<{ task?: Task; date?: string } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => { if (intent === 'new') { setEvModal({}); clearIntent() } }, [intent, clearIntent])
  useEffect(() => { if (view !== 'month' && scroller.current) scroller.current.scrollTop = 7 * HOUR - 8 }, [view])

  const categories = useMemo(() => [...new Set(tasks.map((t) => t.category).filter(Boolean))], [tasks])
  const tasksOn = (d: Date) => tasks.filter((t) => t.due_date === ymd(d))
  const eventsOn = (d: Date) => events.filter((e) => onDay(e, d)).sort((a, b) => (a.all_day === b.all_day ? a.start_at.localeCompare(b.start_at) : a.all_day ? -1 : 1))

  const shift = (dir: -1 | 1) => setCursor((c) => (view === 'month' ? addMonths(c, dir) : addDays(c, dir * (view === 'week' ? 7 : 1))))
  const goToday = () => { setCursor(new Date()); setSelected(new Date()) }
  const title = view === 'month' ? format(cursor, 'MMMM yyyy') : view === 'week' ? `${format(weekDays(cursor, weekStart)[0], 'MMM d')} – ${format(weekDays(cursor, weekStart)[6], 'MMM d, yyyy')}` : format(cursor, 'EEEE, MMMM d, yyyy')
  const upcoming = useMemo(() => events.filter((e) => parseDt(e.end_at) >= new Date()).slice(0, 6), [events])

  const chip = (e: EventItem, small?: boolean) => (
    <button key={e.id} onClick={(ev) => { ev.stopPropagation(); setEvModal({ event: e }) }} title={`${e.title} · ${timeLabel(e)}`}
      className={cn('block w-full truncate rounded-md px-1.5 text-left font-medium', small ? 'py-px text-[11.5px]' : 'py-0.5 text-[12.5px]')} style={{ background: colorHex(e.color) + '26', color: colorHex(e.color) }}>
      {!e.all_day && <span className="opacity-70">{format(parseDt(e.start_at), 'h:mma').toLowerCase()} </span>}{e.title}
    </button>
  )
  const taskChip = (t: Task, small?: boolean) => (
    <button key={'t' + t.id} onClick={(ev) => { ev.stopPropagation(); setTaskModal({ task: t }) }} title={`Task: ${t.title}`}
      className={cn('flex w-full items-center gap-1 truncate rounded-md border border-dashed border-line px-1.5 text-left text-muted', small ? 'py-px text-[11.5px]' : 'py-0.5 text-[12.5px]', t.completed && 'line-through opacity-60')}>
      {t.completed ? <CheckCircle2 size={11} className="shrink-0 text-success" /> : <Circle size={11} className="shrink-0" />}<span className="truncate">{t.title}</span>
    </button>
  )

  const header = (
    <div className="flex flex-wrap items-center gap-3 px-6 pb-3 pt-3">
      <h1 className="min-w-[220px] text-[26px] font-bold tracking-tight">{title}</h1>
      <div className="flex items-center gap-1">
        <IconButton icon={ChevronLeft} label="Previous" onClick={() => shift(-1)} />
        <Button size="sm" onClick={goToday}>Today</Button>
        <IconButton icon={ChevronRight} label="Next" onClick={() => shift(1)} />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Segmented<View> value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} />
        <Button variant="primary" icon={Plus} onClick={() => setEvModal({ start: undefined })}>New event</Button>
      </div>
    </div>
  )

  const modals = (
    <>
      {evModal && <EventModal event={evModal.event} defaultStart={evModal.start} onClose={() => setEvModal(null)} />}
      {taskModal && <TaskModal task={taskModal.task} defaultDate={taskModal.date} categories={categories} onClose={() => setTaskModal(null)} />}
    </>
  )

  /* ---------- Month ---------- */
  if (view === 'month') {
    const grid = monthGrid(cursor, weekStart)
    const head = weekDays(new Date(), weekStart)
    const selEvents = eventsOn(selected), selTasks = tasksOn(selected)
    return (
      <div className="flex h-full flex-col">
        {header}
        <div className="flex min-h-0 flex-1 gap-4 px-6 pb-5">
          <Card className="flex min-w-0 flex-1 flex-col !p-0 overflow-hidden">
            <div className="grid grid-cols-7 border-b border-line/70">
              {head.map((d) => <div key={d.getDay()} className="px-2 py-1.5 text-center text-[11.5px] font-semibold uppercase tracking-wide text-muted">{format(d, 'EEE')}</div>)}
            </div>
            <div className="grid flex-1 grid-cols-7" style={{ gridTemplateRows: `repeat(${grid.length / 7}, minmax(0, 1fr))` }}>
              {grid.map((d) => {
                const evs = eventsOn(d), tks = tasksOn(d)
                const items = [...evs.map((e) => chip(e, true)), ...tks.map((t) => taskChip(t, true))]
                const isToday = sameDay(d, new Date())
                return (
                  <div key={ymd(d)} onClick={() => { setSelected(d); setCursor(d) }} onDoubleClick={() => { const s = new Date(d); s.setHours(9, 0, 0, 0); setEvModal({ start: s }) }}
                    className={cn('flex min-h-0 cursor-default flex-col gap-0.5 overflow-hidden border-b border-r border-line/50 p-1.5 transition hover:bg-surface2/50', !isSameMonth(d, cursor) && 'bg-surface2/30 text-muted/60', sameDay(d, selected) && 'bg-accent/[0.07]')}>
                    <div className={cn('mb-0.5 flex h-6 w-6 items-center justify-center self-end rounded-full text-[12.5px] font-semibold', isToday && 'bg-accent text-white')}>{format(d, 'd')}</div>
                    {items.slice(0, 3)}
                    {items.length > 3 && <span className="px-1 text-[11px] text-muted">+{items.length - 3} more</span>}
                  </div>
                )
              })}
            </div>
          </Card>
          <aside className="flex w-[290px] shrink-0 flex-col gap-4 overflow-y-auto">
            <Card className="!p-4">
              <div className="mb-3 flex items-center justify-between">
                <div><div className="text-[12px] font-semibold uppercase text-muted">{sameDay(selected, new Date()) ? 'Today' : format(selected, 'EEEE')}</div><div className="text-lg font-bold">{format(selected, 'MMMM d')}</div></div>
                <div className="flex gap-1"><IconButton icon={CalendarDays} label="Add event" onClick={() => { const s = new Date(selected); s.setHours(9, 0, 0, 0); setEvModal({ start: s }) }} /><IconButton icon={CheckCircle2} label="Add task for this day" onClick={() => setTaskModal({ date: ymd(selected) })} /></div>
              </div>
              <div className="space-y-1.5">{selEvents.map((e) => <div key={e.id}>{chip(e)}{e.description && <p className="px-1.5 pt-0.5 text-[12px] text-muted">{e.description}</p>}</div>)}{selTasks.map((t) => taskChip(t))}</div>
              {selEvents.length + selTasks.length === 0 && <p className="text-[13px] text-muted">Nothing scheduled. Double-click a day to add an event.</p>}
            </Card>
            <Card className="!p-4">
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Upcoming events</h3>
              {upcoming.length === 0 ? <p className="text-[13px] text-muted">No upcoming events.</p> : (
                <ul className="space-y-2">{upcoming.map((e) => (
                  <li key={e.id}><button onClick={() => setEvModal({ event: e })} className="flex w-full items-start gap-2.5 text-left">
                    <span className="mt-1 h-8 w-1 shrink-0 rounded-full" style={{ background: colorHex(e.color) }} />
                    <span className="min-w-0"><span className="block truncate font-medium">{e.title}</span><span className="text-[12px] text-muted">{format(parseDt(e.start_at), 'EEE, MMM d')} · {timeLabel(e)}</span></span>
                  </button></li>))}
                </ul>)}
            </Card>
          </aside>
        </div>
        {modals}
      </div>
    )
  }

  /* ---------- Week / Day ---------- */
  const days = view === 'week' ? weekDays(cursor, weekStart) : [cursor]
  const cols = `56px repeat(${days.length}, minmax(0, 1fr))`
  const now = new Date()
  return (
    <div className="flex h-full flex-col">
      {header}
      <Card className="mx-6 mb-5 flex min-h-0 flex-1 flex-col overflow-hidden !p-0">
        <div className="grid border-b border-line/70" style={{ gridTemplateColumns: cols }}>
          <div />
          {days.map((d) => (
            <div key={ymd(d)} className="border-l border-line/50 px-2 py-2 text-center">
              <div className="text-[11px] font-semibold uppercase text-muted">{format(d, 'EEE')}</div>
              <div className={cn('mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[17px] font-bold', sameDay(d, now) && 'bg-accent text-white')}>{format(d, 'd')}</div>
            </div>
          ))}
        </div>
        <div className="grid border-b border-line/70" style={{ gridTemplateColumns: cols }}>
          <div className="px-1 py-1.5 text-right text-[10.5px] text-muted">all-day</div>
          {days.map((d) => (
            <div key={ymd(d)} className="min-h-[34px] space-y-0.5 border-l border-line/50 p-1">
              {eventsOn(d).filter((e) => e.all_day).map((e) => chip(e, true))}{tasksOn(d).map((t) => taskChip(t, true))}
            </div>
          ))}
        </div>
        <div ref={scroller} className="flex-1 overflow-y-auto">
          <div className="grid" style={{ gridTemplateColumns: cols, height: 24 * HOUR }}>
            <div className="relative">{Array.from({ length: 24 }, (_, h) => <div key={h} className="absolute right-2 -translate-y-1/2 text-[10.5px] text-muted" style={{ top: h * HOUR }}>{h === 0 ? '' : format(new Date(2000, 0, 1, h), 'h a')}</div>)}</div>
            {days.map((d) => {
              const { out, ds } = layoutDay(events, d)
              return (
                <div key={ymd(d)} className="relative border-l border-line/50" onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect(); const hr = Math.min(23, Math.floor((e.clientY - r.top) / HOUR))
                  const s = new Date(d); s.setHours(hr, 0, 0, 0); setEvModal({ start: s })
                }}>
                  {Array.from({ length: 24 }, (_, h) => <div key={h} className="absolute inset-x-0 border-t border-line/40" style={{ top: h * HOUR }} />)}
                  {out.map(({ e, s, t, lane, lanes }) => {
                    const top = ((s - ds) / 3600000) * HOUR, h = Math.max(20, ((t - s) / 3600000) * HOUR - 2)
                    return (
                      <button key={e.id} onClick={(ev) => { ev.stopPropagation(); setEvModal({ event: e }) }} className="absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-0.5 text-left text-[12px] leading-tight"
                        style={{ top, height: h, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`, background: colorHex(e.color) + '2e', color: colorHex(e.color), borderColor: colorHex(e.color) }}>
                        <div className="truncate font-semibold">{e.title}</div>{h > 34 && <div className="truncate opacity-80">{format(parseDt(e.start_at), 'h:mm a')}</div>}
                      </button>
                    )
                  })}
                  {sameDay(d, now) && <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR }}><span className="-ml-1 h-2 w-2 rounded-full bg-danger" /><span className="h-px flex-1 bg-danger" /></div>}
                </div>
              )
            })}
          </div>
        </div>
      </Card>
      {modals}
    </div>
  )
}

export { todayStr, parseYmd }
