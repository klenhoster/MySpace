import { useEffect, useMemo, useRef, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { Bold, Check, Clock, Code, FileText, Folder as FolderIcon, FolderOpen, FolderPlus, Heading1, Heading2, Inbox, Italic, Link2, List, ListChecks, ListOrdered, Notebook, Pencil, Pin, PinOff, Plus, Quote, Trash2 } from 'lucide-react'
import type { Folder, Note } from '../../shared/types'
import { Button, EmptyState, IconButton, Input, Segmented, Select, SearchInput } from '../components/ui'
import { useConfirm, useToast } from '../components/Feedback'
import { useTable } from '../hooks/useTable'
import { useNav } from '../hooks/useNav'
import { useAutosave } from '../hooks/useAutosave'
import { api } from '../lib/api'
import { db } from '../lib/data'
import { cn, emitChange, errMsg, parseTags, wordCount } from '../lib/utils'
import { format } from 'date-fns'

type Sel = 'all' | 'pinned' | 'recent' | 'none' | number

export default function Notes() {
  const { rows: notes, loading } = useTable('notes')
  const { rows: folders } = useTable('folders')
  const { intent, clearIntent } = useNav()
  const confirm = useConfirm()
  const toast = useToast()
  const [sel, setSel] = useState<Sel>('all')
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [addingFolder, setAddingFolder] = useState(false)
  const [renaming, setRenaming] = useState<number | null>(null)
  const [folderName, setFolderName] = useState('')

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    let out = notes.filter((n) => {
      if (sel === 'pinned') return n.pinned
      if (sel === 'none') return n.folder_id === null
      if (typeof sel === 'number') return n.folder_id === sel
      return true
    })
    if (s) out = out.filter((n) => n.title.toLowerCase().includes(s) || n.content.toLowerCase().includes(s) || n.tags.toLowerCase().includes(s))
    if (sel === 'recent') out = [...out].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 20)
    return out
  }, [notes, sel, q])

  const selected = notes.find((n) => n.id === selectedId) ?? null
  const counts = useMemo(() => {
    const m = new Map<number, number>()
    notes.forEach((n) => { if (n.folder_id) m.set(n.folder_id, (m.get(n.folder_id) ?? 0) + 1) })
    return m
  }, [notes])

  const newNote = async () => {
    try {
      const n = await db.create('notes', { title: '', content: '', folder_id: typeof sel === 'number' ? sel : null, pinned: sel === 'pinned' })
      setSelectedId(n.id)
      setQ('')
    } catch (e) { toast(errMsg(e), 'error') }
  }
  useEffect(() => { if (intent === 'new') { void newNote(); clearIntent() } /* eslint-disable-next-line */ }, [intent])

  const saveFolder = async () => {
    const name = folderName.trim()
    try {
      if (renaming !== null) { if (name) await db.update('folders', renaming, { name }) }
      else if (name) { const f = await db.create('folders', { name }); setSel(f.id) }
    } catch (e) { toast(errMsg(e), 'error') }
    setAddingFolder(false); setRenaming(null); setFolderName('')
  }

  const delFolder = async (f: Folder) => {
    if (!(await confirm({ title: `Delete folder "${f.name}"?`, message: 'Notes inside will not be deleted; they move to "Unfiled".', confirmText: 'Delete folder', danger: true }))) return
    try { await db.remove('folders', f.id); if (sel === f.id) setSel('all') } catch (e) { toast(errMsg(e), 'error') }
  }

  const navBtn = (key: Sel, label: string, Icon: typeof Inbox, count?: number) => (
    <button key={String(key)} onClick={() => setSel(key)} className={cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13.5px] font-medium transition', sel === key ? 'bg-accent/12 text-accent' : 'text-ink/80 hover:bg-ink/5')}>
      <Icon size={16} /><span className="flex-1 truncate">{label}</span>{count !== undefined && <span className="text-[12px] text-muted">{count}</span>}
    </button>
  )

  return (
    <div className="flex h-full">
      {/* Folders */}
      <aside className="flex w-[196px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-line/70 px-2.5 py-3">
        {navBtn('all', 'All Notes', Notebook, notes.length)}
        {navBtn('pinned', 'Pinned', Pin, notes.filter((n) => n.pinned).length)}
        {navBtn('recent', 'Recently edited', Clock)}
        {navBtn('none', 'Unfiled', Inbox, notes.filter((n) => n.folder_id === null).length)}
        <div className="mb-1 mt-4 flex items-center justify-between px-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Folders</span>
          <IconButton icon={FolderPlus} label="New folder" size={15} className="!h-6 !w-6" onClick={() => { setAddingFolder(true); setRenaming(null); setFolderName('') }} />
        </div>
        {folders.map((f) => renaming === f.id ? (
          <Input key={f.id} autoFocus value={folderName} maxLength={80} onChange={(e) => setFolderName(e.target.value)} onBlur={() => void saveFolder()} onKeyDown={(e) => { if (e.key === 'Enter') void saveFolder(); if (e.key === 'Escape') { setRenaming(null) } }} className="!py-1 text-[13px]" />
        ) : (
          <div key={f.id} className="group relative">
            {navBtn(f.id, f.name, sel === f.id ? FolderOpen : FolderIcon, counts.get(f.id) ?? 0)}
            <div className="absolute right-1 top-1/2 hidden -translate-y-1/2 gap-0.5 rounded-md bg-surface group-hover:flex">
              <IconButton icon={Pencil} label="Rename folder" size={13} className="!h-6 !w-6" onClick={() => { setRenaming(f.id); setFolderName(f.name) }} />
              <IconButton icon={Trash2} label="Delete folder" size={13} className="!h-6 !w-6 hover:!text-danger" onClick={() => void delFolder(f)} />
            </div>
          </div>
        ))}
        {addingFolder && <Input autoFocus placeholder="Folder name" value={folderName} maxLength={80} onChange={(e) => setFolderName(e.target.value)} onBlur={() => void saveFolder()} onKeyDown={(e) => { if (e.key === 'Enter') void saveFolder(); if (e.key === 'Escape') { setAddingFolder(false); setFolderName('') } }} className="!py-1 text-[13px]" />}
        {folders.length === 0 && !addingFolder && <p className="px-2.5 text-[12px] text-muted">Create folders to organize your notes.</p>}
      </aside>

      {/* Note list */}
      <section className="flex w-[290px] shrink-0 flex-col border-r border-line/70">
        <div className="flex items-center gap-2 p-3">
          <SearchInput value={q} onChange={setQ} placeholder="Search notes" className="flex-1" />
          <IconButton icon={Plus} label="New note" onClick={() => void newNote()} className="!bg-accent !text-white hover:!brightness-110" />
        </div>
        <div className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          {list.map((n) => (
            <button key={n.id} onClick={() => setSelectedId(n.id)} className={cn('w-full rounded-xl px-3 py-2.5 text-left transition', selectedId === n.id ? 'bg-accent text-white' : 'hover:bg-surface2/80')}>
              <div className="flex items-center gap-1.5">
                {n.pinned && <Pin size={12} className={selectedId === n.id ? 'text-white' : 'text-warn'} fill="currentColor" />}
                <span className="truncate font-semibold">{n.title || 'Untitled note'}</span>
              </div>
              <div className={cn('mt-0.5 line-clamp-2 text-[12.5px]', selectedId === n.id ? 'text-white/80' : 'text-muted')}>{n.content.replace(/[#*>`\-\[\]]/g, '').trim().slice(0, 140) || 'No additional text'}</div>
              <div className={cn('mt-1 flex items-center gap-2 text-[11.5px]', selectedId === n.id ? 'text-white/70' : 'text-muted')}>
                <span>{format(new Date(n.updated_at), 'MMM d, h:mm a')}</span>
                {parseTags(n.tags).slice(0, 2).map((t) => <span key={t}>#{t}</span>)}
              </div>
            </button>
          ))}
          {!loading && list.length === 0 && (
            <EmptyState icon={FileText} compact title={notes.length === 0 ? 'No notes yet' : 'No notes here'} text={q ? 'Nothing matches your search.' : 'Create a note to get started.'} action={!q && <Button size="sm" variant="primary" icon={Plus} onClick={() => void newNote()}>New note</Button>} />
          )}
        </div>
      </section>

      {/* Editor */}
      <section className="min-w-0 flex-1">
        {selected ? <NoteEditor key={selected.id} note={selected} folders={folders} onDeleted={() => setSelectedId(null)} onSearchTag={(t) => setQ(t)} />
          : <div className="flex h-full items-center justify-center"><EmptyState icon={Notebook} title="Select or create a note" text="Your notes are saved automatically on this computer." action={<Button variant="primary" icon={Plus} onClick={() => void newNote()}>New note</Button>} /></div>}
      </section>
    </div>
  )
}

type Mode = 'edit' | 'split' | 'preview'

function NoteEditor({ note, folders, onDeleted, onSearchTag }: { note: Note; folders: Folder[]; onDeleted: () => void; onSearchTag: (t: string) => void }) {
  const confirm = useConfirm()
  const toast = useToast()
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)
  const [tags, setTags] = useState(note.tags)
  const [mode, setMode] = useState<Mode>('split')
  const ta = useRef<HTMLTextAreaElement>(null)
  const { touch, flush, state } = useAutosave<{ title: string; content: string; tags: string }>(async (d) => { await api.update('notes', note.id, d); emitChange() })

  useEffect(() => { void api.update('notes', note.id, { last_opened_at: new Date().toISOString() }).then(emitChange).catch(() => undefined) }, [note.id])
  useEffect(() => { if (!note.title && !note.content) { /* brand new note: focus title */ document.getElementById('note-title')?.focus() } }, [note.id, note.title, note.content])

  const edit = (patch: Partial<{ title: string; content: string; tags: string }>) => {
    const next = { title, content, tags, ...patch }
    if (patch.title !== undefined) setTitle(patch.title)
    if (patch.content !== undefined) setContent(patch.content)
    if (patch.tags !== undefined) setTags(patch.tags)
    touch(next)
  }

  const html = useMemo(() => (mode === 'edit' ? '' : DOMPurify.sanitize(marked.parse(content, { gfm: true, breaks: true, async: false }) as string)), [content, mode])

  const fmt = (kind: 'bold' | 'italic' | 'code' | 'link' | 'h1' | 'h2' | 'ul' | 'ol' | 'task' | 'quote') => {
    const el = ta.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e } = el
    const sel = content.slice(s, e)
    let text = content, a = s, b = e
    const wrap = (l: string, r: string, ph: string) => { const inner = sel || ph; text = content.slice(0, s) + l + inner + r + content.slice(e); a = s + l.length; b = a + inner.length }
    const prefix = (fn: (i: number) => string) => {
      const start = content.lastIndexOf('\n', s - 1) + 1
      const endIdx = content.indexOf('\n', e); const end = endIdx === -1 ? content.length : endIdx
      const block = content.slice(start, end).split('\n').map((ln, i) => fn(i) + ln).join('\n')
      text = content.slice(0, start) + block + content.slice(end); a = start; b = start + block.length
    }
    if (kind === 'bold') wrap('**', '**', 'bold text')
    else if (kind === 'italic') wrap('*', '*', 'italic text')
    else if (kind === 'code') (sel.includes('\n') ? wrap('```\n', '\n```', 'code') : wrap('`', '`', 'code'))
    else if (kind === 'link') { wrap('[', '](https://)', 'link text') }
    else if (kind === 'h1') prefix(() => '# ')
    else if (kind === 'h2') prefix(() => '## ')
    else if (kind === 'ul') prefix(() => '- ')
    else if (kind === 'ol') prefix((i) => `${i + 1}. `)
    else if (kind === 'task') prefix(() => '- [ ] ')
    else prefix(() => '> ')
    edit({ content: text })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a, b) })
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey)) return
    if (e.key === 'b') { e.preventDefault(); fmt('bold') } else if (e.key === 'i') { e.preventDefault(); fmt('italic') } else if (e.key === 's') { e.preventDefault(); void flush() }
  }

  const del = async () => {
    if (!(await confirm({ title: 'Delete note?', message: `"${title || 'Untitled note'}" will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return
    try { await db.remove('notes', note.id); onDeleted(); toast('Note deleted') } catch (e) { toast(errMsg(e), 'error') }
  }

  const tools: [typeof Bold, string, Parameters<typeof fmt>[0]][] = [[Bold, 'Bold (Ctrl+B)', 'bold'], [Italic, 'Italic (Ctrl+I)', 'italic'], [Heading1, 'Heading 1', 'h1'], [Heading2, 'Heading 2', 'h2'], [List, 'Bulleted list', 'ul'], [ListOrdered, 'Numbered list', 'ol'], [ListChecks, 'Checklist', 'task'], [Quote, 'Quote', 'quote'], [Code, 'Code', 'code'], [Link2, 'Link', 'link']]
  const status = { saved: 'Saved', saving: 'Saving…', dirty: 'Editing…', error: 'Could not save' }[state]

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line/70 px-5 py-2.5">
        <Select aria-label="Folder" className="!w-auto !py-1 text-[13px]" value={note.folder_id ?? ''} onChange={(e) => void db.update('notes', note.id, { folder_id: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Unfiled</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </Select>
        <Segmented<Mode> value={mode} onChange={setMode} options={[{ value: 'edit', label: 'Edit' }, { value: 'split', label: 'Split' }, { value: 'preview', label: 'Preview' }]} />
        <span className={cn('ml-auto flex items-center gap-1 text-[12px]', state === 'error' ? 'text-danger' : 'text-muted')}>{state === 'saved' && <Check size={13} />}{status}</span>
        <IconButton icon={note.pinned ? PinOff : Pin} label={note.pinned ? 'Unpin note' : 'Pin note'} onClick={() => void db.update('notes', note.id, { pinned: !note.pinned })} className={note.pinned ? '!text-warn' : ''} />
        <IconButton icon={Trash2} label="Delete note" className="hover:!text-danger" onClick={() => void del()} />
      </div>
      <div className="px-6 pt-4">
        <input id="note-title" value={title} onChange={(e) => edit({ title: e.target.value })} maxLength={200} placeholder="Title" className="w-full bg-transparent text-[26px] font-bold tracking-tight outline-none placeholder:text-muted/50" />
        <div className="mt-1 flex items-center gap-2 text-[12.5px]">
          <span className="text-muted">Tags</span>
          <input value={tags} onChange={(e) => edit({ tags: e.target.value })} maxLength={500} placeholder="comma, separated" className="min-w-[120px] flex-1 bg-transparent outline-none placeholder:text-muted/50" />
          {parseTags(tags).map((t) => <button key={t} onClick={() => onSearchTag(t)} className="rounded-md bg-accent/10 px-1.5 py-0.5 text-accent hover:bg-accent/20">#{t}</button>)}
        </div>
      </div>
      {mode !== 'preview' && (
        <div className="mx-6 mt-3 flex items-center gap-0.5 rounded-lg bg-surface2 p-1">
          {tools.map(([Icon, label, k]) => <IconButton key={k} icon={Icon} label={label} size={15} className="!h-7 !w-7" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt(k)} />)}
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-4 px-6 pb-3 pt-3">
        {mode !== 'preview' && <textarea ref={ta} value={content} onChange={(e) => edit({ content: e.target.value })} onKeyDown={onKey} spellCheck placeholder="Start writing… Markdown is supported." className={cn('selectable h-full resize-none bg-transparent font-mono text-[13.5px] leading-relaxed outline-none placeholder:text-muted/50', mode === 'split' ? 'w-1/2 border-r border-line/70 pr-4' : 'w-full')} />}
        {mode !== 'edit' && (
          <div className={cn('md h-full overflow-y-auto', mode === 'split' ? 'w-1/2' : 'w-full')}
            onClick={(e) => { const a = (e.target as HTMLElement).closest('a'); if (a) { e.preventDefault(); const h = a.getAttribute('href') ?? ''; if (/^https?:/i.test(h)) void api.openExternal(h) } }}>
            {content.trim() ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <p className="text-muted">Nothing to preview yet.</p>}
          </div>
        )}
      </div>
      <div className="flex items-center gap-4 border-t border-line/70 px-6 py-1.5 text-[12px] text-muted">
        <span>{wordCount(content)} words</span><span>{content.length} characters</span>
        <span className="ml-auto">Edited {format(new Date(note.updated_at), 'MMM d, yyyy h:mm a')}</span>
      </div>
    </div>
  )
}
