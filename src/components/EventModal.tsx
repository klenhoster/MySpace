import { useState } from 'react'
import { addHours, format } from 'date-fns'
import type { EventItem } from '../../shared/types'
import { Button, ColorPicker, Field, Input, Modal, Textarea } from './ui'
import { useConfirm, useToast } from './Feedback'
import { db } from '../lib/data'
import { dtLocal, parseDt } from '../lib/dates'
import { errMsg } from '../lib/utils'

export function EventModal({ event, defaultStart, onClose }: { event?: EventItem; defaultStart?: Date; onClose: () => void }) {
  const toast = useToast()
  const confirm = useConfirm()
  const base = defaultStart ?? (() => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d })()
  const s0 = event ? parseDt(event.start_at) : base
  const e0 = event ? parseDt(event.end_at) : addHours(base, 1)
  const [title, setTitle] = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  const [allDay, setAllDay] = useState(event?.all_day ?? false)
  const [sd, setSd] = useState(format(s0, 'yyyy-MM-dd'))
  const [st, setSt] = useState(format(s0, 'HH:mm'))
  const [ed, setEd] = useState(format(e0, 'yyyy-MM-dd'))
  const [et, setEt] = useState(format(e0, 'HH:mm'))
  const [color, setColor] = useState(event?.color ?? 'blue')
  const [error, setError] = useState<string | null>(null)

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!title.trim()) { setError('Please enter a title'); return }
    if (!sd || !ed || (!allDay && (!st || !et))) { setError('Please fill in the start and end'); return }
    const start_at = allDay ? `${sd}T00:00` : `${sd}T${st}`
    const end_at = allDay ? `${ed}T23:59` : `${ed}T${et}`
    if (parseDt(end_at) < parseDt(start_at) || (!allDay && parseDt(end_at) <= parseDt(start_at))) { setError('The end must be after the start'); return }
    try {
      const data = { title: title.trim(), description, start_at, end_at, all_day: allDay, color }
      if (event) await db.update('events', event.id, data); else await db.create('events', data)
      toast(event ? 'Event updated' : 'Event added')
      onClose()
    } catch (err) { setError(errMsg(err)) }
  }

  const del = async () => {
    if (!event || !(await confirm({ title: 'Delete event?', message: `"${event.title}" will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return
    try { await db.remove('events', event.id); toast('Event deleted'); onClose() } catch (err) { setError(errMsg(err)) }
  }

  return (
    <Modal title={event ? 'Edit event' : 'New event'} onClose={onClose}
      footer={<>{event && <Button variant="danger" className="mr-auto" onClick={() => void del()}>Delete</Button>}<Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => void save()}>{event ? 'Save' : 'Add event'}</Button></>}>
      <form onSubmit={save} className="space-y-3.5">
        <Field label="Title" error={error}><Input autoFocus value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError(null) }} placeholder="Event title" /></Field>
        <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />All-day event</label>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts"><Input type="date" value={sd} onChange={(e) => { setSd(e.target.value); if (e.target.value > ed) setEd(e.target.value) }} /></Field>
          {!allDay && <Field label="Start time"><Input type="time" value={st} onChange={(e) => setSt(e.target.value)} /></Field>}
          <Field label="Ends"><Input type="date" value={ed} min={sd} onChange={(e) => setEd(e.target.value)} /></Field>
          {!allDay && <Field label="End time"><Input type="time" value={et} onChange={(e) => setEt(e.target.value)} /></Field>}
        </div>
        <Field label="Description"><Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional notes" /></Field>
        <Field label="Color"><ColorPicker value={color} onChange={setColor} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}

export { dtLocal }
