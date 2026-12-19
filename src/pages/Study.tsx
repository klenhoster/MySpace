import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { endOfWeek, format, startOfWeek } from 'date-fns'
import { BookOpen, CheckCircle2, Circle, CircleDot, Clock, Copy, ExternalLink, FolderKanban, GraduationCap, Hammer, Pencil, Plus, ShieldCheck, Terminal, Timer, Trash2 } from 'lucide-react'
import type { RefKind, StudyItem, StudyKind, StudyRef, StudyStatus, StudySubject } from '../../shared/types'
import { Badge, Button, Card, CardTitle, ColorPicker, Dot, EmptyState, Field, IconButton, Input, Modal, Page, PageHeader, ProgressBar, Ring, SearchInput, Segmented, Select, StatCard, Textarea } from '../components/ui'
import { useConfirm, useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useSettings } from '../hooks/useSettings'
import { api } from '../lib/api'
import { db } from '../lib/data'
import { lastNDays, parseYmd, todayStr, ymd } from '../lib/dates'
import { cn, colorHex, errMsg, hoursLabel, pct } from '../lib/utils'

type Tab = 'overview' | 'tracker' | 'notes' | 'commands' | 'tools'
const KIND: Record<StudyKind, { label: string; plural: string }> = {
  room: { label: 'TryHackMe room', plural: 'TryHackMe rooms' }, course: { label: 'Course', plural: 'Courses' },
  lesson: { label: 'Lesson', plural: 'Lessons' }, milestone: { label: 'Milestone', plural: 'Learning milestones' },
}
const STATUS: Record<StudyStatus, { label: string; next: StudyStatus }> = { todo: { label: 'To do', next: 'in_progress' }, in_progress: { label: 'In progress', next: 'done' }, done: { label: 'Done', next: 'todo' } }
const STARTERS: [string, string][] = [['TryHackMe', 'red'], ['SOC Level 1', 'blue'], ['Blue Team', 'teal'], ['Courses', 'purple']]

export default function Study() {
  const { rows: subjects } = useTable('study_subjects')
  const { rows: items } = useTable('study_items')
  const { rows: sessions } = useTable('study_sessions')
  const { settings, weekStart } = useSettings()
  const { intent, clearIntent } = useNav()
  const confirm = useConfirm()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('overview')
  const [subjectFilter, setSubjectFilter] = useState<'all' | 'none' | number>('all')
  const [sessionModal, setSessionModal] = useState(false)
  const [subjectModal, setSubjectModal] = useState<{ subject?: StudySubject } | null>(null)
  const [itemModal, setItemModal] = useState<{ item?: StudyItem } | null>(null)

  useEffect(() => { if (intent === 'new') { setSessionModal(true); clearIntent() } }, [intent, clearIntent])

  const run = async (fn: () => Promise<unknown>) => { try { await fn() } catch (e) { toast(errMsg(e), 'error') } }
  const subjectName = (id: number | null) => subjects.find((s) => s.id === id)
  const totalMin = sessions.reduce((a, s) => a + s.minutes, 0)
  const now = new Date()
  const ws = ymd(startOfWeek(now, { weekStartsOn: weekStart })), we = ymd(endOfWeek(now, { weekStartsOn: weekStart }))
  const weekMin = sessions.filter((s) => s.date >= ws && s.date <= we).reduce((a, s) => a + s.minutes, 0)
  const goalMin = Number(settings.weeklyStudyGoal) * 60
  const doneItems = items.filter((i) => i.status === 'done').length
  const chart = lastNDays(14).map((d) => ({ label: format(d, 'MMM d'), hours: Math.round((sessions.filter((s) => s.date === ymd(d)).reduce((a, s) => a + s.minutes, 0) / 60) * 100) / 100 }))

  const addStarters = () => run(async () => { for (const [name, color] of STARTERS) await db.create('study_subjects', { name, color }); toast('Starter subjects added') })
  const delSubject = async (s: StudySubject) => {
    if (!(await confirm({ title: `Delete "${s.name}"?`, message: 'Its items and sessions stay, but will no longer belong to a subject.', confirmText: 'Delete subject', danger: true }))) return
    await run(async () => { await db.remove('study_subjects', s.id); if (subjectFilter === s.id) setSubjectFilter('all') })
  }
  const delItem = async (i: StudyItem) => { if (await confirm({ title: 'Delete item?', message: `"${i.title}" will be permanently deleted.`, confirmText: 'Delete', danger: true })) await run(() => db.remove('study_items', i.id)) }

  const tabs: { value: Tab; label: string }[] = [{ value: 'overview', label: 'Overview' }, { value: 'tracker', label: 'Tracker' }, { value: 'notes', label: 'Notes' }, { value: 'commands', label: 'Commands' }, { value: 'tools', label: 'Tools' }]

  /* ---------- Tracker data ---------- */
  const scoped = items.filter((i) => subjectFilter === 'all' || (subjectFilter === 'none' ? i.subject_id === null : i.subject_id === subjectFilter))
  const scopedDone = scoped.filter((i) => i.status === 'done').length

  return (
    <Page>
      <PageHeader title="Cybersecurity Study" subtitle="TryHackMe, SOC Level 1, Blue Team and anything else you are learning."
        actions={<><Button icon={Timer} onClick={() => setSessionModal(true)}>Log study time</Button><Button variant="primary" icon={Plus} onClick={() => setItemModal({})}>Add item</Button></>} />
      <Segmented<Tab> className="mb-5" value={tab} onChange={setTab} options={tabs} />

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-4">
            <StatCard icon={Clock} label="Total study time" value={hoursLabel(totalMin)} sub={`${sessions.length} sessions`} color="#0a84ff" />
            <Card className="flex items-center gap-4 !p-4"><Ring value={pct(weekMin, goalMin)} color="#30d158" size={52}>{pct(weekMin, goalMin)}%</Ring><div><div className="text-[12px] font-medium text-muted">This week</div><div className="text-[22px] font-bold leading-tight">{hoursLabel(weekMin)}</div><div className="text-[12px] text-muted">goal {settings.weeklyStudyGoal}h</div></div></Card>
            <StatCard icon={CheckCircle2} label="Completed" value={`${doneItems} / ${items.length}`} sub="rooms, lessons & more" color="#bf5af2" />
            <StatCard icon={FolderKanban} label="Subjects" value={subjects.length} sub="your learning areas" color="#ff9f0a" />
          </div>
          {subjects.length === 0 && items.length === 0 && sessions.length === 0 ? (
            <Card><EmptyState icon={ShieldCheck} title="Set up your study tracker" text="Create your own subjects (for example TryHackMe or SOC Level 1), then add rooms, courses and lessons, and log your study hours."
              action={<div className="flex gap-2"><Button variant="primary" icon={Plus} onClick={() => setSubjectModal({})}>Create a subject</Button><Button onClick={() => void addStarters()}>Add starter subjects</Button></div>} /></Card>
          ) : (
            <div className="grid grid-cols-[1fr_380px] gap-5">
              <div className="space-y-5">
                <Card>
                  <CardTitle icon={Clock}>Study hours · last 14 days</CardTitle>
                  <div className="h-[210px]"><ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
                      <XAxis dataKey="label" interval={1} tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} />
                      <Tooltip cursor={{ fill: 'rgb(var(--surface2))' }} formatter={(v) => [`${v} h`, 'Studied']} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10 }} />
                      <Bar dataKey="hours" fill="rgb(var(--accent))" radius={[6, 6, 0, 0]} maxBarSize={26} />
                    </BarChart></ResponsiveContainer></div>
                </Card>
                <Card>
                  <CardTitle icon={FolderKanban} action={<Button size="sm" icon={Plus} onClick={() => setSubjectModal({})}>Subject</Button>}>Subjects</CardTitle>
                  {subjects.length === 0 ? <p className="text-[13px] text-muted">No subjects yet. Create one to group your learning.</p> : (
                    <div className="space-y-4">{subjects.map((s) => {
                      const its = items.filter((i) => i.subject_id === s.id), done = its.filter((i) => i.status === 'done').length
                      const mins = sessions.filter((x) => x.subject_id === s.id).reduce((a, x) => a + x.minutes, 0)
                      return (
                        <div key={s.id} className="group">
                          <div className="mb-1.5 flex items-center gap-2"><Dot color={s.color} /><span className="font-medium">{s.name}</span><span className="text-[12.5px] text-muted">{done}/{its.length} done · {hoursLabel(mins)}</span>
                            <span className="ml-auto flex opacity-0 group-hover:opacity-100"><IconButton icon={Pencil} label="Edit subject" size={14} className="!h-6 !w-6" onClick={() => setSubjectModal({ subject: s })} /><IconButton icon={Trash2} label="Delete subject" size={14} className="!h-6 !w-6 hover:!text-danger" onClick={() => void delSubject(s)} /></span>
                            <span className="w-9 text-right text-[13px] font-semibold tabular-nums">{pct(done, its.length)}%</span></div>
                          <ProgressBar value={pct(done, its.length)} color={colorHex(s.color)} />
                        </div>)
                    })}</div>)}
                </Card>
              </div>
              <Card className="h-fit">
                <CardTitle icon={Timer}>Recent sessions</CardTitle>
                {sessions.length === 0 ? <p className="text-[13px] text-muted">No study time logged yet.</p> : (
                  <ul className="space-y-1">{sessions.slice(0, 9).map((s) => (
                    <li key={s.id} className="group flex items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-surface2/60">
                      <Dot color={subjectName(s.subject_id)?.color ?? 'gray'} />
                      <div className="min-w-0 flex-1"><div className="truncate font-medium">{subjectName(s.subject_id)?.name ?? 'General study'}</div><div className="text-[12px] text-muted">{format(parseYmd(s.date), 'EEE, MMM d')}{s.note && ` · ${s.note}`}</div></div>
                      <span className="font-semibold tabular-nums">{hoursLabel(s.minutes)}</span>
                      <IconButton icon={Trash2} label="Delete session" size={14} className="!h-6 !w-6 opacity-0 hover:!text-danger group-hover:opacity-100" onClick={() => void run(() => db.remove('study_sessions', s.id))} />
                    </li>))}</ul>)}
              </Card>
            </div>
          )}
        </div>
      )}

      {tab === 'tracker' && (
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {([['all', 'All'], ...subjects.map((s) => [s.id, s.name] as [number, string]), ['none', 'No subject']] as [ 'all' | 'none' | number, string][]).map(([k, label]) => (
              <button key={String(k)} onClick={() => setSubjectFilter(k)} className={cn('rounded-full px-3 py-1 text-[13px] font-medium transition', subjectFilter === k ? 'bg-accent text-white' : 'bg-surface2 text-ink/80 hover:bg-line')}>{label}</button>
            ))}
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => setSubjectModal({})}>Subject</Button>
          </div>
          <Card className="mb-4 !p-4"><div className="mb-2 flex justify-between text-[13px]"><span className="font-medium">Progress</span><span className="text-muted">{scopedDone} of {scoped.length} done · {pct(scopedDone, scoped.length)}%</span></div><ProgressBar value={pct(scopedDone, scoped.length)} color="rgb(var(--success))" /></Card>
          {scoped.length === 0 ? (
            <Card><EmptyState icon={GraduationCap} title="Nothing to track here yet" text="Add TryHackMe rooms, courses, lessons or milestones and move them from To do to Done." action={<Button variant="primary" icon={Plus} onClick={() => setItemModal({})}>Add item</Button>} /></Card>
          ) : (
            <div className="space-y-4">{(Object.keys(KIND) as StudyKind[]).map((k) => {
              const list = scoped.filter((i) => i.kind === k)
              if (!list.length) return null
              return (
                <Card key={k} className="!p-3">
                  <h3 className="mb-1 px-3 pt-1 text-[12px] font-semibold uppercase tracking-wide text-muted">{KIND[k].plural} <span className="font-normal">· {list.filter((i) => i.status === 'done').length}/{list.length}</span></h3>
                  {list.map((i) => {
                    const sub = subjectName(i.subject_id)
                    const Icon = i.status === 'done' ? CheckCircle2 : i.status === 'in_progress' ? CircleDot : Circle
                    return (
                      <div key={i.id} className="group flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-surface2/70">
                        <button aria-label={`Status: ${STATUS[i.status].label}. Click to change`} title={`${STATUS[i.status].label} — click to change`} onClick={() => void run(() => db.update('study_items', i.id, { status: STATUS[i.status].next }))}
                          className={cn('transition active:scale-90', i.status === 'done' ? 'text-success' : i.status === 'in_progress' ? 'text-warn' : 'text-muted')}><Icon size={21} /></button>
                        <div className="min-w-0 flex-1"><div className={cn('truncate font-medium', i.status === 'done' && 'text-muted line-through')}>{i.title}</div>{i.notes && <div className="truncate text-[12.5px] text-muted">{i.notes}</div>}</div>
                        {sub && <Badge color={colorHex(sub.color)}>{sub.name}</Badge>}
                        <Badge>{STATUS[i.status].label}</Badge>
                        {i.url && <IconButton icon={ExternalLink} label="Open link" size={15} onClick={() => void api.openExternal(i.url)} />}
                        <div className="flex opacity-0 group-hover:opacity-100"><IconButton icon={Pencil} label="Edit item" onClick={() => setItemModal({ item: i })} /><IconButton icon={Trash2} label="Delete item" className="hover:!text-danger" onClick={() => void delItem(i)} /></div>
                      </div>)
                  })}
                </Card>)
            })}</div>)}
        </div>
      )}

      {(tab === 'notes' || tab === 'commands' || tab === 'tools') && <RefLibrary key={tab} kind={tab === 'notes' ? 'note' : tab === 'commands' ? 'command' : 'tool'} />}

      {sessionModal && <SessionModal subjects={subjects} onClose={() => setSessionModal(false)} />}
      {subjectModal && <SubjectModal subject={subjectModal.subject} onClose={() => setSubjectModal(null)} />}
      {itemModal && <ItemModal item={itemModal.item} subjects={subjects} defaultSubject={typeof subjectFilter === 'number' ? subjectFilter : null} onClose={() => setItemModal(null)} />}
    </Page>
  )
}

/* ---------- Notes / Commands / Tools library ---------- */
const REF = {
  note: { title: 'Cybersecurity notes', single: 'note', icon: BookOpen, titleLabel: 'Title', contentLabel: 'Note', empty: 'Keep your study notes here: concepts, frameworks, exam tips.' },
  command: { title: 'Useful commands', single: 'command', icon: Terminal, titleLabel: 'What it does', contentLabel: 'Command', empty: 'Save commands you keep forgetting: Windows, Linux, networking, PowerShell, Splunk searches…' },
  tool: { title: 'Tools reference', single: 'tool', icon: Hammer, titleLabel: 'Tool name', contentLabel: 'What it is used for', empty: 'Build your own tools library: Wireshark, Splunk, Sysmon, Velociraptor…' },
} as const

function RefLibrary({ kind }: { kind: RefKind }) {
  const { rows, loading } = useTable('study_refs')
  const confirm = useConfirm()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [modal, setModal] = useState<{ ref?: StudyRef } | null>(null)
  const cfg = REF[kind]
  const mine = rows.filter((r) => r.kind === kind)
  const cats = [...new Set(mine.map((r) => r.category).filter(Boolean))].sort()
  const list = mine.filter((r) => (cat === 'all' || r.category === cat) && (!q.trim() || [r.title, r.content, r.category, r.tags].some((x) => x.toLowerCase().includes(q.trim().toLowerCase()))))
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast('Copied to clipboard') } catch { toast('Could not copy', 'error') } }
  const del = async (r: StudyRef) => {
    if (!(await confirm({ title: `Delete ${cfg.single}?`, message: `"${r.title}" will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return
    try { await db.remove('study_refs', r.id) } catch (e) { toast(errMsg(e), 'error') }
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder={`Search ${cfg.title.toLowerCase()}`} className="w-64" />
        {cats.length > 0 && <Select className="!w-auto !py-1.5" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="all">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>}
        <Button variant="primary" icon={Plus} className="ml-auto" onClick={() => setModal({})}>New {cfg.single}</Button>
      </div>
      {!loading && list.length === 0 ? (
        <Card><EmptyState icon={cfg.icon} title={mine.length === 0 ? `No ${cfg.single}s yet` : 'Nothing matches'} text={mine.length === 0 ? cfg.empty : 'Try a different search or category.'} action={mine.length === 0 && <Button variant="primary" icon={Plus} onClick={() => setModal({})}>Add {cfg.single}</Button>} /></Card>
      ) : (
        <div className={cn('grid gap-3', kind === 'command' ? 'grid-cols-1' : 'grid-cols-2')}>
          {list.map((r) => (
            <Card key={r.id} className="group !p-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><div className="font-semibold">{r.title}</div><div className="mt-1 flex flex-wrap gap-1.5">{r.category && <Badge>{r.category}</Badge>}{r.tags.split(',').map((t) => t.trim()).filter(Boolean).map((t) => <Badge key={t} color="#0a84ff">#{t}</Badge>)}</div></div>
                <div className="flex opacity-0 group-hover:opacity-100">
                  {r.url && <IconButton icon={ExternalLink} label="Open link" size={15} onClick={() => void api.openExternal(r.url)} />}
                  {r.content && <IconButton icon={Copy} label="Copy" size={15} onClick={() => void copy(r.content)} />}
                  <IconButton icon={Pencil} label="Edit" size={15} onClick={() => setModal({ ref: r })} />
                  <IconButton icon={Trash2} label="Delete" size={15} className="hover:!text-danger" onClick={() => void del(r)} />
                </div>
              </div>
              {r.content && (kind === 'command'
                ? <pre className="selectable mt-3 overflow-x-auto rounded-lg bg-surface2 px-3 py-2 font-mono text-[13px]">{r.content}</pre>
                : <p className="selectable mt-2 line-clamp-6 whitespace-pre-wrap text-[13.5px] text-ink/85">{r.content}</p>)}
            </Card>
          ))}
        </div>)}
      {modal && <RefModal kind={kind} item={modal.ref} categories={cats} onClose={() => setModal(null)} />}
    </div>
  )
}

function RefModal({ kind, item, categories, onClose }: { kind: RefKind; item?: StudyRef; categories: string[]; onClose: () => void }) {
  const toast = useToast()
  const cfg = REF[kind]
  const [title, setTitle] = useState(item?.title ?? '')
  const [content, setContent] = useState(item?.content ?? '')
  const [category, setCategory] = useState(item?.category ?? '')
  const [tags, setTags] = useState(item?.tags ?? '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!title.trim()) { setError(`Please enter: ${cfg.titleLabel.toLowerCase()}`); return }
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) { setError('Links must start with http:// or https://'); return }
    try {
      const data = { kind, title: title.trim(), content, category: category.trim(), tags, url: url.trim() }
      if (item) await db.update('study_refs', item.id, data); else await db.create('study_refs', data)
      toast('Saved'); onClose()
    } catch (err) { setError(errMsg(err)) }
  }
  return (
    <Modal wide title={`${item ? 'Edit' : 'New'} ${cfg.single}`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>Save</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label={cfg.titleLabel} error={error}><Input autoFocus value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError(null) }} /></Field>
        <Field label={cfg.contentLabel}><Textarea rows={kind === 'command' ? 3 : 7} value={content} onChange={(e) => setContent(e.target.value)} className={kind === 'command' ? 'font-mono text-[13px]' : ''} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category"><Input list="ref-cats" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} placeholder={kind === 'tool' ? 'e.g. SIEM, Network' : 'e.g. Windows, Network'} /><datalist id="ref-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
          <Field label="Tags" hint="Comma separated"><Input value={tags} maxLength={300} onChange={(e) => setTags(e.target.value)} /></Field>
        </div>
        {kind === 'tool' && <Field label="Website (optional)"><Input value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

/* ---------- Modals ---------- */
function SessionModal({ subjects, onClose }: { subjects: StudySubject[]; onClose: () => void }) {
  const toast = useToast()
  const [subject, setSubject] = useState('')
  const [date, setDate] = useState(todayStr())
  const [h, setH] = useState('1')
  const [m, setM] = useState('0')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const minutes = (parseInt(h || '0', 10) || 0) * 60 + (parseInt(m || '0', 10) || 0)
    if (minutes < 1) { setError('Enter how long you studied'); return }
    if (minutes > 1440) { setError('A session cannot be longer than 24 hours'); return }
    try { await db.create('study_sessions', { subject_id: subject ? Number(subject) : null, date, minutes, note: note.trim() }); toast('Study time logged'); onClose() } catch (err) { setError(errMsg(err)) }
  }
  return (
    <Modal title="Log study time" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>Log time</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label="Subject"><Select value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">General study</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Hours"><Input type="number" min={0} max={24} value={h} onChange={(e) => { setH(e.target.value); setError(null) }} /></Field>
          <Field label="Minutes"><Input type="number" min={0} max={59} value={m} onChange={(e) => { setM(e.target.value); setError(null) }} /></Field>
        </div>
        {error && <p className="text-[12px] text-danger">{error}</p>}
        <Field label="What did you study?"><Input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="Optional, e.g. Splunk room" /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

function SubjectModal({ subject, onClose }: { subject?: StudySubject; onClose: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(subject?.name ?? '')
  const [color, setColor] = useState(subject?.color ?? 'blue')
  const [error, setError] = useState<string | null>(null)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!name.trim()) { setError('Please enter a name'); return }
    try { if (subject) await db.update('study_subjects', subject.id, { name: name.trim(), color }); else await db.create('study_subjects', { name: name.trim(), color }); toast('Subject saved'); onClose() } catch (err) { setError(errMsg(err)) }
  }
  return (
    <Modal title={subject ? 'Edit subject' : 'New subject'} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>Save</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label="Subject or category" error={error}><Input autoFocus value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setError(null) }} placeholder="e.g. SOC Level 1, Networking, Malware analysis" /></Field>
        <Field label="Color"><ColorPicker value={color} onChange={setColor} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

function ItemModal({ item, subjects, defaultSubject, onClose }: { item?: StudyItem; subjects: StudySubject[]; defaultSubject: number | null; onClose: () => void }) {
  const toast = useToast()
  const [title, setTitle] = useState(item?.title ?? '')
  const [kind, setKind] = useState<StudyKind>(item?.kind ?? 'room')
  const [subject, setSubject] = useState(String(item ? item.subject_id ?? '' : defaultSubject ?? ''))
  const [status, setStatus] = useState<StudyStatus>(item?.status ?? 'todo')
  const [url, setUrl] = useState(item?.url ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!title.trim()) { setError('Please enter a title'); return }
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) { setError('Links must start with http:// or https://'); return }
    try {
      const data = { title: title.trim(), kind, subject_id: subject ? Number(subject) : null, status, url: url.trim(), notes }
      if (item) await db.update('study_items', item.id, data); else await db.create('study_items', data)
      toast('Saved'); onClose()
    } catch (err) { setError(errMsg(err)) }
  }
  return (
    <Modal title={item ? 'Edit item' : 'Add study item'} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>{item ? 'Save' : 'Add item'}</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label="Title" error={error}><Input autoFocus value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError(null) }} placeholder="e.g. Windows Event Logs room" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type"><Select value={kind} onChange={(e) => setKind(e.target.value as StudyKind)}>{(Object.keys(KIND) as StudyKind[]).map((k) => <option key={k} value={k}>{KIND[k].label}</option>)}</Select></Field>
          <Field label="Status"><Select value={status} onChange={(e) => setStatus(e.target.value as StudyStatus)}>{(Object.keys(STATUS) as StudyStatus[]).map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}</Select></Field>
        </div>
        <Field label="Subject"><Select value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">No subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Link (optional)"><Input value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://tryhackme.com/room/…" /></Field>
        <Field label="Notes"><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
