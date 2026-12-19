import { useEffect, useState } from 'react'
import { Archive, Download, FileJson, FileSpreadsheet, FolderOpen, FolderInput, Info, Monitor, Moon, Palette, RotateCcw, ShieldAlert, Sun, User } from 'lucide-react'
import type { ActionResult, AppInfo, Settings } from '../../shared/types'
import { Button, Card, CardTitle, Field, Input, Page, PageHeader, Segmented, Select } from '../components/ui'
import { useToast } from '../components/Feedback'
import { useSettings } from '../hooks/useSettings'
import { api } from '../lib/api'
import { errMsg } from '../lib/utils'

export default function SettingsPage() {
  const { settings, set } = useSettings()
  const toast = useToast()
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [name, setName] = useState(settings.userName)
  const [goal, setGoal] = useState(settings.weeklyStudyGoal)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => { void api.appInfo().then(setInfo).catch(() => undefined) }, [])

  const save = async <K extends keyof Settings>(k: K, v: Settings[K], quiet = false) => {
    try { await set(k, v); if (!quiet) toast('Saved') } catch (e) { toast(errMsg(e), 'error') }
  }
  const act = async (key: string, fn: () => Promise<ActionResult>) => {
    setBusy(key)
    try { const r = await fn(); if (r.ok) toast(r.message ?? 'Done'); else if (!r.canceled) toast(r.message ?? 'Something went wrong', 'error') } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(null) }
  }

  const row = (icon: React.ReactNode, title: string, desc: string, action: React.ReactNode) => (
    <div className="flex items-center gap-4 border-b border-line/60 py-3 last:border-0 last:pb-0 first:pt-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface2 text-muted">{icon}</div>
      <div className="min-w-0 flex-1"><div className="font-medium">{title}</div><div className="text-[12.5px] text-muted">{desc}</div></div>
      {action}
    </div>
  )

  return (
    <Page>
      <PageHeader title="Settings" subtitle="Everything stays on this computer." />
      <div className="mx-auto max-w-3xl space-y-5">
        <Card>
          <CardTitle icon={Palette}>Appearance</CardTitle>
          <Segmented value={settings.theme} onChange={(v) => void save('theme', v, true)} options={[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'Match system', icon: Monitor }]} />
        </Card>

        <Card>
          <CardTitle icon={User}>Preferences</CardTitle>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Your name" hint="Used in the dashboard greeting"><Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => { if (name.trim() !== settings.userName) void save('userName', name.trim()) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} /></Field>
            <Field label="Week starts on"><Select value={settings.weekStart} onChange={(e) => void save('weekStart', e.target.value as Settings['weekStart'])}><option value="1">Monday</option><option value="0">Sunday</option></Select></Field>
            <Field label="Weekly study goal (hours)"><Input type="number" min={0} max={168} value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={() => { if (goal !== settings.weeklyStudyGoal) void save('weeklyStudyGoal', String(Math.max(0, Math.min(168, Number(goal) || 0)))).then(() => setGoal(String(Math.max(0, Math.min(168, Number(goal) || 0))))) }} /></Field>
          </div>
        </Card>

        <Card>
          <CardTitle icon={Archive}>Data management</CardTitle>
          {row(<Download size={18} />, 'Back up database', 'Save a copy of all your data as a single file.', <Button disabled={busy !== null} onClick={() => void act('backup', api.backup)}>Back up…</Button>)}
          {row(<RotateCcw size={18} />, 'Restore from backup', 'Replace current data with a backup file. A safety copy is kept.', <Button disabled={busy !== null} onClick={() => void act('restore', api.restore)}>Restore…</Button>)}
          {row(<FolderInput size={18} />, 'Export notes', 'Save every note as a Markdown (.md) file, organized by folder.', <Button disabled={busy !== null} onClick={() => void act('notes', api.exportNotes)}>Export notes…</Button>)}
          {row(<FileSpreadsheet size={18} />, 'Export tasks', 'Save all tasks as a spreadsheet (CSV) or JSON file.', <div className="flex gap-2"><Button icon={FileSpreadsheet} disabled={busy !== null} onClick={() => void act('csv', () => api.exportTasks('csv'))}>CSV</Button><Button icon={FileJson} disabled={busy !== null} onClick={() => void act('json', () => api.exportTasks('json'))}>JSON</Button></div>)}
          {row(<FolderOpen size={18} />, 'Open data folder', 'Show where MySpace keeps your database and automatic safety copies.', <Button onClick={() => void api.openDataFolder()}>Open folder</Button>)}
        </Card>

        <Card className="border-danger/30">
          <CardTitle icon={ShieldAlert}>Danger zone</CardTitle>
          {row(<ShieldAlert size={18} className="text-danger" />, 'Delete all data', 'Permanently removes every task, note, event, habit, goal, study record and journal entry. A safety backup is created first.', <Button variant="danger" disabled={busy !== null} onClick={() => void act('clear', api.clearAll)}>Delete all data…</Button>)}
        </Card>

        <Card>
          <CardTitle icon={Info}>About MySpace</CardTitle>
          <dl className="selectable grid grid-cols-[150px_1fr] gap-y-2 text-[13.5px]">
            <dt className="text-muted">Application</dt><dd className="font-medium">MySpace</dd>
            <dt className="text-muted">Version</dt><dd>{info?.version ?? '…'}</dd>
            <dt className="text-muted">Storage</dt><dd>Local SQLite database. Nothing is sent over the internet.</dd>
            <dt className="text-muted">Data folder</dt><dd className="break-all">{info?.dataPath ?? '…'}</dd>
            <dt className="text-muted">Database file</dt><dd className="break-all">{info?.dbPath ?? '…'}</dd>
            <dt className="text-muted">Runtime</dt><dd>{info ? `Electron ${info.electron} · Chromium ${info.chrome.split('.')[0]} · Node ${info.node} · ${info.platform}` : '…'}</dd>
          </dl>
        </Card>
      </div>
    </Page>
  )
}
