import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { BookHeart, Check, Plus, Trash2 } from 'lucide-react'
import type { JournalEntry, Mood } from '../../shared/types'
import { Button, EmptyState, IconButton, Input, SearchInput } from '../components/ui'
import { useConfirm, useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useAutosave } from '../hooks/useAutosave'
import { api } from '../lib/api'
import { db } from '../lib/data'
import { parseYmd, todayStr } from '../lib/dates'
import { cn, emitChange, errMsg, wordCount } from '../lib/utils'

export const MOODS: { value: Mood; emoji: string; label: string }[] = [
  { value: 'great', emoji: '😄', label: 'Great' }, { value: 'good', emoji: '🙂', label: 'Good' }, { value: 'okay', emoji: '😐', label: 'Okay' },
  { value: 'low', emoji: '😕', label: 'Low' }, { value: 'bad', emoji: '😞', label: 'Bad' },
]
const moodEmoji = (m: Mood) => MOODS.find((x) => x.value === m)?.emoji ?? '😐'

export default function Journal() {
  const { rows: entries, loading } = useTable('journal')
  const { intent, clearIntent } = useNav()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return entries.filter((e) => (!dateFilter || e.date === dateFilter) && (!s || e.title.toLowerCase().includes(s) || e.content.toLowerCase().includes(s)))
  }, [entries, q, dateFilter])

  const groups = useMemo(() => {
    const m = new Map<string, JournalEntry[]>()
    list.forEach((e) => { const k = format(parseYmd(e.date), 'MMMM yyyy'); m.set(k, [...(m.get(k) ?? []), e]) })
    return [...m.entries()]
  }, [list])

  const create = async () => {
    try {
      const existing = entries.find((e) => e.date === todayStr() && !e.title && !e.content)
      const e = existing ?? await db.create('journal', { date: todayStr(), mood: 'okay', title: '', content: '' })
      setQ(''); setDateFilter(''); setSelectedId(e.id)
    } catch (err) { toast(errMsg(err), 'error') }
  }
  useEffect(() => { if (intent === 'new') { void create(); clearIntent() } /* eslint-disable-next-line */ }, [intent])

  const selected = entries.find((e) => e.id === selectedId) ?? null

  return (
    <div className="flex h-full">
      <aside className="flex w-[300px] shrink-0 flex-col border-r border-line/70">
        <div className="space-y-2 p-3">
          <div className="flex items-center gap-2">
            <h1 className="flex-1 pl-1 text-[22px] font-bold tracking-tight">Journal</h1>
            <Button variant="primary" size="sm" icon={Plus} onClick={() => void create()}>New entry</Button>
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="Search entries" />
          <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} aria-label="Browse by date" className="!py-1.5" />
          {dateFilter && <button className="px-1 text-[12px] text-accent" onClick={() => setDateFilter('')}>Show all dates</button>}
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {groups.map(([month, items]) => (
            <div key={month} className="mb-2">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">{month}</div>
              {items.map((e) => (
                <button key={e.id} onClick={() => setSelectedId(e.id)} className={cn('flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition', selectedId === e.id ? 'bg-accent text-white' : 'hover:bg-surface2/80')}>
                  <span className="text-xl leading-none">{moodEmoji(e.mood)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.title || 'Untitled entry'}</span>
                    <span className={cn('block text-[12px]', selectedId === e.id ? 'text-white/75' : 'text-muted')}>{format(parseYmd(e.date), 'EEE, MMM d')}</span>
                    <span className={cn('line-clamp-1 text-[12.5px]', selectedId === e.id ? 'text-white/80' : 'text-muted')}>{e.content || 'No text'}</span>
                  </span>
                </button>
              ))}
            </div>
          ))}
          {!loading && list.length === 0 && <EmptyState compact icon={BookHeart} title={entries.length === 0 ? 'No entries yet' : 'No entries found'} text={entries.length === 0 ? 'Write about your day. Entries stay private on this computer.' : 'Try a different search or date.'} />}
        </div>
      </aside>
      <section className="min-w-0 flex-1">
        {selected ? <Editor key={selected.id} entry={selected} onDeleted={() => setSelectedId(null)} />
          : <div className="flex h-full items-center justify-center"><EmptyState icon={BookHeart} title="Your private journal" text="Select an entry, or start a new one for today." action={<Button variant="primary" icon={Plus} onClick={() => void create()}>New entry</Button>} /></div>}
      </section>
    </div>
  )
}

function Editor({ entry, onDeleted }: { entry: JournalEntry; onDeleted: () => void }) {
  const confirm = useConfirm()
  const toast = useToast()
  const [title, setTitle] = useState(entry.title)
  const [content, setContent] = useState(entry.content)
  const { touch, state } = useAutosave<{ title: string; content: string }>(async (d) => { await api.update('journal', entry.id, d); emitChange() })
  const edit = (p: Partial<{ title: string; content: string }>) => {
    const n = { title, content, ...p }
    if (p.title !== undefined) setTitle(p.title)
    if (p.content !== undefined) setContent(p.content)
    touch(n)
  }
  const del = async () => {
    if (!(await confirm({ title: 'Delete entry?', message: 'This journal entry will be permanently deleted.', confirmText: 'Delete', danger: true }))) return
    try { await db.remove('journal', entry.id); onDeleted(); toast('Entry deleted') } catch (e) { toast(errMsg(e), 'error') }
  }
  const status = { saved: 'Saved', saving: 'Saving…', dirty: 'Editing…', error: 'Could not save' }[state]
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-line/70 px-6 py-2.5">
        <Input type="date" value={entry.date} onChange={(e) => { if (e.target.value) void db.update('journal', entry.id, { date: e.target.value }) }} className="!w-auto !py-1" aria-label="Entry date" />
        <div className="flex gap-1" role="radiogroup" aria-label="Mood">
          {MOODS.map((m) => (
            <button key={m.value} role="radio" aria-checked={entry.mood === m.value} title={m.label} onClick={() => void db.update('journal', entry.id, { mood: m.value })}
              className={cn('flex h-9 w-9 items-center justify-center rounded-lg text-xl transition', entry.mood === m.value ? 'bg-accent/15 ring-2 ring-accent/50' : 'opacity-60 hover:bg-surface2 hover:opacity-100')}>{m.emoji}</button>
          ))}
        </div>
        <span className={cn('ml-auto flex items-center gap-1 text-[12px]', state === 'error' ? 'text-danger' : 'text-muted')}>{state === 'saved' && <Check size={13} />}{status}</span>
        <IconButton icon={Trash2} label="Delete entry" className="hover:!text-danger" onClick={() => void del()} />
      </div>
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-8 pb-4 pt-6">
        <div className="text-[13px] font-medium text-muted">{format(parseYmd(entry.date), 'EEEE, MMMM d, yyyy')}</div>
        <input value={title} onChange={(e) => edit({ title: e.target.value })} maxLength={200} placeholder="Give your day a title" className="mt-1 w-full bg-transparent text-[28px] font-bold tracking-tight outline-none placeholder:text-muted/50" />
        <textarea value={content} onChange={(e) => edit({ content: e.target.value })} placeholder="How was your day? What are you grateful for? What did you learn?" className="selectable mt-3 min-h-0 flex-1 resize-none bg-transparent text-[15.5px] leading-relaxed outline-none placeholder:text-muted/50" />
        <div className="text-[12px] text-muted">{wordCount(content)} words</div>
      </div>
    </div>
  )
}
