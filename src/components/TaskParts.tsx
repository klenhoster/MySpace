import { useState } from 'react'
import { Pencil, Trash2, CalendarDays, Tag } from 'lucide-react'
import type { Priority, Task } from '../../shared/types'
import { Badge, Button, Checkbox, Field, IconButton, Input, Modal, Select, Textarea } from './ui'
import { db } from '../lib/data'
import { daysLeft, relDay, todayStr } from '../lib/dates'
import { cn, errMsg } from '../lib/utils'
import { useToast } from './Feedback'

export const PRIORITY: Record<Priority, { label: string; color: string }> = {
  high: { label: 'High', color: '#ff453a' },
  medium: { label: 'Medium', color: '#ff9f0a' },
  low: { label: 'Low', color: '#0a84ff' },
}

export function TaskRow({ task, onEdit, onDelete, compact }: { task: Task; onEdit?: (t: Task) => void; onDelete?: (t: Task) => void; compact?: boolean }) {
  const toast = useToast()
  const overdue = !task.completed && task.due_date !== null && daysLeft(task.due_date) < 0
  const toggle = async () => { try { await db.update('tasks', task.id, { completed: !task.completed }) } catch (e) { toast(errMsg(e), 'error') } }
  return (
    <div onClick={() => onEdit?.(task)} className={cn('group flex items-start gap-3 rounded-xl px-3 py-2.5 transition hover:bg-surface2/70', onEdit && 'cursor-pointer')}>
      <div className="pt-0.5"><Checkbox checked={task.completed} onChange={toggle} color={PRIORITY[task.priority].color} label={`Mark "${task.title}" ${task.completed ? 'not done' : 'done'}`} /></div>
      <div className="min-w-0 flex-1">
        <div className={cn('truncate font-medium', task.completed && 'text-muted line-through')}>{task.title}</div>
        {!compact && task.description && <div className="mt-0.5 line-clamp-1 text-[12.5px] text-muted">{task.description}</div>}
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {task.due_date && <Badge className={overdue ? '!bg-danger/10 !text-danger' : ''}><CalendarDays size={11} />{relDay(task.due_date)}</Badge>}
          <Badge color={PRIORITY[task.priority].color}>{PRIORITY[task.priority].label}</Badge>
          {task.category && <Badge><Tag size={11} />{task.category}</Badge>}
        </div>
      </div>
      {(onEdit || onDelete) && (
        <div className="flex opacity-0 transition group-hover:opacity-100">
          {onEdit && <IconButton icon={Pencil} label="Edit task" onClick={(e) => { e.stopPropagation(); onEdit(task) }} />}
          {onDelete && <IconButton icon={Trash2} label="Delete task" className="hover:!text-danger" onClick={(e) => { e.stopPropagation(); onDelete(task) }} />}
        </div>
      )}
    </div>
  )
}

export function TaskModal({ task, defaultDate, categories, onClose }: { task?: Task; defaultDate?: string; categories: string[]; onClose: () => void }) {
  const toast = useToast()
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium')
  const [due, setDue] = useState(task ? task.due_date ?? '' : defaultDate ?? todayStr())
  const [category, setCategory] = useState(task?.category ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setError('Please enter a title'); return }
    setBusy(true)
    try {
      const data = { title: title.trim(), description, priority, due_date: due || null, category: category.trim() }
      if (task) await db.update('tasks', task.id, data); else await db.create('tasks', data)
      toast(task ? 'Task updated' : 'Task added')
      onClose()
    } catch (err) { setError(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title={task ? 'Edit task' : 'New task'} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={busy} onClick={(e) => void submit(e as unknown as React.FormEvent)}>{task ? 'Save' : 'Add task'}</Button></>}>
      <form onSubmit={submit} className="space-y-3.5">
        <Field label="Title" error={error}><Input autoFocus value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError(null) }} placeholder="What needs to be done?" /></Field>
        <Field label="Description"><Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional details" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </Select>
          </Field>
          <Field label="Due date"><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        <Field label="Category">
          <Input list="task-categories" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Study, Personal, College" />
          <datalist id="task-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
