import { useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { endOfMonth, format, startOfMonth, startOfWeek } from 'date-fns'
import { CalendarCheck, CalendarRange, Flame, Pencil, Plus, Trash2, Trophy } from 'lucide-react'
import type { Habit } from '../../shared/types'
import { Button, Card, CardTitle, Checkbox, ColorPicker, EmptyState, Field, IconButton, Input, Modal, Page, PageHeader, ProgressBar, Segmented, StatCard } from '../components/ui'
import { useConfirm, useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useSettings } from '../hooks/useSettings'
import { api } from '../lib/api'
import { db } from '../lib/data'
import { lastNDays, todayStr, ymd } from '../lib/dates'
import { completionRate, habitDates, streaks } from '../lib/stats'
import { cn, colorHex, emitChange, errMsg } from '../lib/utils'
import { useEffect } from 'react'

export default function Habits() {
  const { rows: all } = useTable('habits')
  const { rows: logs, loading } = useTable('habit_logs')
  const { weekStart } = useSettings()
  const { intent, clearIntent } = useNav()
  const confirm = useConfirm()
  const toast = useToast()
  const [modal, setModal] = useState<{ habit?: Habit } | null>(null)
  const [range, setRange] = useState<'week' | 'month'>('week')

  useEffect(() => { if (intent === 'new') { setModal({}); clearIntent() } }, [intent, clearIntent])

  const habits = all.filter((h) => !h.archived)
  const dates = useMemo(() => habitDates(logs), [logs])
  const today = todayStr()
  const doneToday = habits.filter((h) => dates.get(h.id)?.has(today)).length
  const now = new Date()
  const weekRate = completionRate(habits, dates, startOfWeek(now, { weekStartsOn: weekStart }), now)
  const monthRate = completionRate(habits, dates, startOfMonth(now), endOfMonth(now))
  const days = lastNDays(range === 'week' ? 7 : 30)
  const chart = days.map((d) => ({ label: format(d, range === 'week' ? 'EEE' : 'd'), pct: completionRate(habits, dates, d, d) }))
  const last7 = lastNDays(7)

  const toggle = async (h: Habit, date: string) => {
    try { await api.toggleHabit(h.id, date); emitChange() } catch (e) { toast(errMsg(e), 'error') }
  }
  const del = async (h: Habit) => {
    if (!(await confirm({ title: `Delete "${h.name}"?`, message: 'This habit and its whole history will be permanently deleted.', confirmText: 'Delete', danger: true }))) return
    try { await db.remove('habits', h.id); toast('Habit deleted') } catch (e) { toast(errMsg(e), 'error') }
  }

  return (
    <Page>
      <PageHeader title="Habits" subtitle="Small actions, repeated daily." actions={<Button variant="primary" icon={Plus} onClick={() => setModal({})}>New habit</Button>} />
      {!loading && habits.length === 0 ? (
        <Card><EmptyState icon={Flame} title="No habits yet" text="Create a habit like “Read 20 pages” or “Practice TryHackMe” and check it off each day to build a streak." action={<Button variant="primary" icon={Plus} onClick={() => setModal({})}>Create your first habit</Button>} /></Card>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-3 gap-4">
            <StatCard icon={CalendarCheck} label="Today" value={`${doneToday} / ${habits.length}`} sub="habits completed" color="#30d158" />
            <StatCard icon={CalendarRange} label="This week" value={`${weekRate}%`} sub="completion rate" color="#0a84ff" />
            <StatCard icon={Trophy} label="This month" value={`${monthRate}%`} sub="completion rate" color="#ff9f0a" />
          </div>
          <div className="grid grid-cols-[1fr_380px] gap-5">
            <div className="space-y-3">
              {habits.map((h) => {
                const set = dates.get(h.id)
                const { current, best } = streaks(set)
                const mRate = completionRate([h], dates, startOfMonth(now), endOfMonth(now))
                const c = colorHex(h.color)
                return (
                  <Card key={h.id} className="group !p-4">
                    <div className="flex items-center gap-3">
                      <Checkbox checked={!!set?.has(today)} onChange={() => void toggle(h, today)} color={c} label={`Mark ${h.name} done today`} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold">{h.name}</div>
                        <div className="mt-0.5 flex items-center gap-3 text-[12.5px] text-muted">
                          <span className="flex items-center gap-1" style={current > 0 ? { color: '#ff9f0a' } : undefined}><Flame size={13} />{current} day streak</span>
                          <span>Best {best}</span><span>{mRate}% this month</span>
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        {last7.map((d) => {
                          const k = ymd(d), on = !!set?.has(k)
                          return (
                            <button key={k} onClick={() => void toggle(h, k)} title={`${format(d, 'EEE, MMM d')} — ${on ? 'done' : 'not done'}`} aria-label={`${h.name} on ${format(d, 'MMM d')}`}
                              className="flex flex-col items-center gap-1">
                              <span className="text-[10px] uppercase text-muted">{format(d, 'EEEEE')}</span>
                              <span className={cn('h-5 w-5 rounded-full border-[1.5px] transition', k === today && !on && 'ring-2 ring-accent/30')} style={{ background: on ? c : 'transparent', borderColor: on ? c : 'rgb(var(--line))' }} />
                            </button>
                          )
                        })}
                      </div>
                      <div className="flex opacity-0 transition group-hover:opacity-100">
                        <IconButton icon={Pencil} label="Edit habit" onClick={() => setModal({ habit: h })} />
                        <IconButton icon={Trash2} label="Delete habit" className="hover:!text-danger" onClick={() => void del(h)} />
                      </div>
                    </div>
                    <ProgressBar value={mRate} color={c} className="mt-3 !h-1.5" />
                  </Card>
                )
              })}
            </div>
            <Card className="h-fit">
              <CardTitle action={<Segmented value={range} onChange={setRange} options={[{ value: 'week', label: '7 days' }, { value: 'month', label: '30 days' }]} />}>Completion</CardTitle>
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  {range === 'week' ? (
                    <BarChart data={chart} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} />
                      <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                      <Tooltip cursor={{ fill: 'rgb(var(--surface2))' }} formatter={(v) => [`${v}%`, 'Completed']} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10 }} />
                      <Bar dataKey="pct" fill="rgb(var(--success))" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  ) : (
                    <AreaChart data={chart} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                      <defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#30d158" stopOpacity={0.35} /><stop offset="100%" stopColor="#30d158" stopOpacity={0} /></linearGradient></defs>
                      <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} interval={4} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                      <Tooltip formatter={(v) => [`${v}%`, 'Completed']} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10 }} />
                      <Area type="monotone" dataKey="pct" stroke="#30d158" strokeWidth={2.5} fill="url(#hg)" />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
      {modal && <HabitModal habit={modal.habit} onClose={() => setModal(null)} />}
    </Page>
  )
}

function HabitModal({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(habit?.name ?? '')
  const [color, setColor] = useState(habit?.color ?? 'green')
  const [error, setError] = useState<string | null>(null)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!name.trim()) { setError('Please enter a habit name'); return }
    try {
      if (habit) await db.update('habits', habit.id, { name: name.trim(), color }); else await db.create('habits', { name: name.trim(), color })
      toast(habit ? 'Habit updated' : 'Habit created'); onClose()
    } catch (err) { setError(errMsg(err)) }
  }
  return (
    <Modal title={habit ? 'Edit habit' : 'New habit'} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>{habit ? 'Save' : 'Create habit'}</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label="Habit name" error={error}><Input autoFocus value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setError(null) }} placeholder="e.g. Practice TryHackMe for 30 minutes" /></Field>
        <Field label="Color"><ColorPicker value={color} onChange={setColor} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
