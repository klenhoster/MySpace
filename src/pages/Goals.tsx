import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from 'date-fns'
import { CalendarDays, CheckCircle2, ChevronDown, ChevronRight, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import type { Goal, Milestone } from '../../shared/types'
import { Badge, Button, Card, CardTitle, Checkbox, EmptyState, Field, IconButton, Input, Modal, Page, PageHeader, ProgressBar, Segmented, Select, Textarea } from '../components/ui'
import { useConfirm, useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { db } from '../lib/data'
import { daysLeft, parseYmd } from '../lib/dates'
import { cn, errMsg, pct } from '../lib/utils'

const progressOf = (g: Goal, ms: Milestone[]): number => (g.completed ? 100 : ms.length === 0 ? 0 : pct(ms.filter((m) => m.done).length, ms.length))

export default function Goals() {
  const { rows: goals, loading } = useTable('goals')
  const { rows: milestones } = useTable('milestones')
  const { intent, clearIntent } = useNav()
  const confirm = useConfirm()
  const toast = useToast()
  const [filter, setFilter] = useState<'active' | 'completed' | 'all'>('active')
  const [category, setCategory] = useState('all')
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [modal, setModal] = useState<{ goal?: Goal } | null>(null)
  const [newMs, setNewMs] = useState<Record<number, string>>({})

  useEffect(() => { if (intent === 'new') { setModal({}); clearIntent() } }, [intent, clearIntent])

  const byGoal = useMemo(() => { const m = new Map<number, Milestone[]>(); milestones.forEach((x) => m.set(x.goal_id, [...(m.get(x.goal_id) ?? []), x])); return m }, [milestones])
  const categories = useMemo(() => [...new Set(goals.map((g) => g.category).filter(Boolean))].sort(), [goals])
  const list = goals.filter((g) => (filter === 'all' || (filter === 'completed') === g.completed) && (category === 'all' || g.category === category))
  const active = goals.filter((g) => !g.completed)
  const barData = active.map((g) => ({ name: g.title.length > 22 ? g.title.slice(0, 21) + '…' : g.title, progress: progressOf(g, byGoal.get(g.id) ?? []) }))
  const pie = [{ name: 'Completed', value: goals.filter((g) => g.completed).length, color: '#30d158' }, { name: 'In progress', value: active.length, color: '#0a84ff' }].filter((x) => x.value > 0)

  const toggleOpen = (id: number) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const run = async (fn: () => Promise<unknown>) => { try { await fn() } catch (e) { toast(errMsg(e), 'error') } }
  const del = async (g: Goal) => {
    if (!(await confirm({ title: 'Delete goal?', message: `"${g.title}" and its milestones will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return
    await run(async () => { await db.remove('goals', g.id); toast('Goal deleted') })
  }
  const addMs = async (g: Goal) => {
    const t = (newMs[g.id] ?? '').trim()
    if (!t) return
    await run(async () => { await db.create('milestones', { goal_id: g.id, title: t }); setNewMs((s) => ({ ...s, [g.id]: '' })) })
  }

  return (
    <Page>
      <PageHeader title="Goals" subtitle={`${active.length} in progress · ${goals.length - active.length} completed`} actions={<Button variant="primary" icon={Plus} onClick={() => setModal({})}>New goal</Button>} />
      {!loading && goals.length === 0 ? (
        <Card><EmptyState icon={Target} title="No goals yet" text="Set a goal, add milestones, and watch your progress grow." action={<Button variant="primary" icon={Plus} onClick={() => setModal({})}>Create a goal</Button>} /></Card>
      ) : (
        <div className="grid grid-cols-[1fr_340px] gap-5">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Segmented value={filter} onChange={setFilter} options={[{ value: 'active', label: 'Active' }, { value: 'completed', label: 'Completed' }, { value: 'all', label: 'All' }]} />
              {categories.length > 0 && <Select className="!w-auto !py-1.5" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category"><option value="all">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</Select>}
            </div>
            <div className="space-y-3">
              {list.length === 0 && <Card><EmptyState compact icon={Target} title="No goals here" text="Try another filter." /></Card>}
              {list.map((g) => {
                const ms = byGoal.get(g.id) ?? []
                const p = progressOf(g, ms)
                const dl = g.deadline ? daysLeft(g.deadline) : null
                const isOpen = open.has(g.id)
                return (
                  <Card key={g.id} className="group !p-0">
                    <div className="flex cursor-pointer items-start gap-3 p-4" onClick={() => toggleOpen(g.id)}>
                      <Checkbox checked={g.completed} onChange={(v) => void run(() => db.update('goals', g.id, { completed: v }))} color="#30d158" label={`Mark ${g.title} completed`} />
                      <div className="min-w-0 flex-1">
                        <div className={cn('text-[15px] font-semibold', g.completed && 'text-muted line-through')}>{g.title}</div>
                        {g.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{g.description}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {g.category && <Badge>{g.category}</Badge>}
                          {g.deadline && <Badge className={!g.completed && dl !== null && dl < 0 ? '!bg-danger/10 !text-danger' : ''}><CalendarDays size={11} />{format(parseYmd(g.deadline), 'MMM d, yyyy')}{!g.completed && dl !== null && ` · ${dl < 0 ? `${-dl}d overdue` : dl === 0 ? 'due today' : `${dl}d left`}`}</Badge>}
                          {ms.length > 0 && <Badge>{ms.filter((m) => m.done).length}/{ms.length} milestones</Badge>}
                        </div>
                        <div className="mt-3 flex items-center gap-3"><ProgressBar value={p} color={g.completed ? '#30d158' : undefined} /><span className="w-10 text-right text-[13px] font-semibold tabular-nums">{p}%</span></div>
                      </div>
                      <div className="flex items-center">
                        <div className="flex opacity-0 transition group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                          <IconButton icon={Pencil} label="Edit goal" onClick={() => setModal({ goal: g })} />
                          <IconButton icon={Trash2} label="Delete goal" className="hover:!text-danger" onClick={() => void del(g)} />
                        </div>
                        {isOpen ? <ChevronDown size={18} className="text-muted" /> : <ChevronRight size={18} className="text-muted" />}
                      </div>
                    </div>
                    {isOpen && (
                      <div className="anim-fade border-t border-line/70 px-4 pb-4 pt-3">
                        <h4 className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Milestones</h4>
                        {ms.length === 0 && <p className="py-1 text-[13px] text-muted">No milestones yet. Break this goal into steps.</p>}
                        {ms.map((m) => (
                          <div key={m.id} className="group/m flex items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-surface2/60">
                            <Checkbox checked={m.done} onChange={(v) => void run(() => db.update('milestones', m.id, { done: v }))} label={`Milestone ${m.title}`} />
                            <span className={cn('flex-1', m.done && 'text-muted line-through')}>{m.title}</span>
                            <IconButton icon={Trash2} label="Remove milestone" size={14} className="!h-7 !w-7 opacity-0 hover:!text-danger group-hover/m:opacity-100" onClick={() => void run(() => db.remove('milestones', m.id))} />
                          </div>
                        ))}
                        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); void addMs(g) }}>
                          <Input value={newMs[g.id] ?? ''} maxLength={200} onChange={(e) => setNewMs((s) => ({ ...s, [g.id]: e.target.value }))} placeholder="Add a milestone" className="!py-1.5" />
                          <Button type="submit" icon={Plus}>Add</Button>
                        </form>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          </div>
          <div className="space-y-4">
            <Card>
              <CardTitle icon={CheckCircle2}>Overview</CardTitle>
              <div className="flex items-center gap-4">
                <div className="h-[120px] w-[120px]">
                  <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pie} dataKey="value" innerRadius={36} outerRadius={56} paddingAngle={3} stroke="none">{pie.map((e) => <Cell key={e.name} fill={e.color} />)}</Pie></PieChart></ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-[13px]">{pie.map((e) => <div key={e.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: e.color }} />{e.name}<b className="ml-auto pl-3">{e.value}</b></div>)}</div>
              </div>
            </Card>
            <Card>
              <CardTitle icon={Target}>Active goal progress</CardTitle>
              {barData.length === 0 ? <p className="text-[13px] text-muted">No active goals.</p> : (
                <div style={{ height: Math.max(120, barData.length * 44 + 20) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barData} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid horizontal={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                      <XAxis type="number" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--ink))', fontSize: 11.5 }} />
                      <Tooltip cursor={{ fill: 'rgb(var(--surface2))' }} formatter={(v) => [`${v}%`, 'Progress']} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10 }} />
                      <Bar dataKey="progress" fill="rgb(var(--accent))" radius={[0, 6, 6, 0]} barSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>)}
            </Card>
          </div>
        </div>
      )}
      {modal && <GoalModal goal={modal.goal} categories={categories} onClose={() => setModal(null)} />}
    </Page>
  )
}

function GoalModal({ goal, categories, onClose }: { goal?: Goal; categories: string[]; onClose: () => void }) {
  const toast = useToast()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [category, setCategory] = useState(goal?.category ?? '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!title.trim()) { setError('Please enter a title'); return }
    try {
      const data = { title: title.trim(), description, category: category.trim(), deadline: deadline || null }
      if (goal) await db.update('goals', goal.id, data); else await db.create('goals', data)
      toast(goal ? 'Goal updated' : 'Goal created'); onClose()
    } catch (err) { setError(errMsg(err)) }
  }
  return (
    <Modal title={goal ? 'Edit goal' : 'New goal'} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>{goal ? 'Save' : 'Create goal'}</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label="Goal" error={error}><Input autoFocus value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError(null) }} placeholder="What do you want to achieve?" /></Field>
        <Field label="Description"><Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why does it matter? What does success look like?" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Input list="goal-cats" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Career" /><datalist id="goal-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
          <Field label="Deadline"><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
