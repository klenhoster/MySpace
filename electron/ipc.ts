import { app, dialog, ipcMain, shell, nativeTheme, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { Store, ValidationError, checkBackupFile, safeFileName, toCsv } from './database'
import type { ActionResult, AppInfo } from '../shared/types'

export const TITLEBAR = {
  light: { color: '#f5f5f7', symbolColor: '#1c1c1e' },
  dark: { color: '#1c1c1e', symbolColor: '#f5f5f7' },
}

export function openExternalSafe(url: string): void {
  try {
    const u = new URL(url)
    if (u.protocol === 'https:' || u.protocol === 'http:') void shell.openExternal(u.toString())
  } catch { /* ignore invalid URLs */ }
}

const stamp = () => new Date().toISOString().slice(0, 10)

export function registerIpc(store: Store, getWin: () => BrowserWindow | null, isTrusted: (url: string) => boolean): void {
  const backupsDir = path.join(path.dirname(store.file), '..', 'backups')

  function handle<A extends unknown[], R>(channel: string, fn: (...args: A) => R | Promise<R>): void {
    ipcMain.handle(channel, async (event: IpcMainInvokeEvent, ...args: unknown[]) => {
      const url = event.senderFrame?.url ?? ''
      if (!isTrusted(url)) throw new Error('Blocked request from an untrusted page')
      return fn(...(args as A))
    })
  }

  handle('db:list', (t: unknown, f: unknown) => store.list(t, f))
  handle('db:create', (t: unknown, d: unknown) => store.create(t, d))
  handle('db:update', (t: unknown, id: unknown, d: unknown) => store.update(t, id, d))
  handle('db:remove', (t: unknown, id: unknown) => store.remove(t, id))
  handle('habits:toggle', (id: unknown, date: unknown) => store.toggleHabit(id, date))
  handle('settings:get', () => store.getSettings())
  handle('settings:set', (k: unknown, v: unknown) => {
    const s = store.setSetting(k, v)
    if (k === 'theme') nativeTheme.themeSource = s.theme as 'light' | 'dark' | 'system'
    return s
  })

  handle('window:titlebar', (dark: unknown) => {
    const c = dark === true ? TITLEBAR.dark : TITLEBAR.light
    try { getWin()?.setTitleBarOverlay({ ...c, height: 36 }) } catch { /* not supported on this platform */ }
    getWin()?.setBackgroundColor(c.color)
  })

  handle('app:info', (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
    dataPath: app.getPath('userData'),
    dbPath: store.file,
    platform: `${process.platform} ${process.arch}`,
  }))

  handle('data:backup', async (): Promise<ActionResult> => {
    const win = getWin()
    const opts = {
      title: 'Save MySpace backup',
      defaultPath: path.join(app.getPath('documents'), `MySpace-backup-${stamp()}.db`),
      filters: [{ name: 'MySpace backup', extensions: ['db'] }],
    }
    const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return { ok: false, canceled: true }
    store.backupTo(r.filePath)
    return { ok: true, message: `Backup saved to ${r.filePath}` }
  })

  handle('data:restore', async (): Promise<ActionResult> => {
    const win = getWin()
    const open = {
      title: 'Choose a MySpace backup to restore',
      properties: ['openFile' as const],
      filters: [{ name: 'MySpace backup', extensions: ['db'] }],
    }
    const r = win ? await dialog.showOpenDialog(win, open) : await dialog.showOpenDialog(open)
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true }
    const file = r.filePaths[0]
    const problem = checkBackupFile(file)
    if (problem) return { ok: false, message: problem }
    const msg = {
      type: 'warning' as const,
      buttons: ['Restore backup', 'Cancel'],
      defaultId: 1, cancelId: 1,
      title: 'Restore backup',
      message: 'Replace all current MySpace data with this backup?',
      detail: 'Your current data is saved to a safety copy first, so this can be undone.',
    }
    const c = win ? await dialog.showMessageBox(win, msg) : await dialog.showMessageBox(msg)
    if (c.response !== 0) return { ok: false, canceled: true }
    const safety = store.restoreFrom(file, backupsDir)
    const done = { type: 'info' as const, message: 'Backup restored', detail: `Your previous data was kept at:\n${safety}` }
    if (win) await dialog.showMessageBox(win, done)
    win?.webContents.reload()
    return { ok: true, message: `Backup restored. Your previous data was kept at ${safety}` }
  })

  handle('data:export-notes', async (): Promise<ActionResult> => {
    const win = getWin()
    const opts = { title: 'Choose where to export your notes', properties: ['openDirectory' as const, 'createDirectory' as const] }
    const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true }
    const items = store.notesForExport()
    if (items.length === 0) return { ok: false, message: 'There are no notes to export yet.' }
    const out = path.join(r.filePaths[0], `MySpace-Notes-${stamp()}`)
    fs.mkdirSync(out, { recursive: true })
    const used = new Set<string>()
    for (const { note, folder } of items) {
      const dir = folder ? path.join(out, safeFileName(folder, 'Folder')) : out
      fs.mkdirSync(dir, { recursive: true })
      const base = safeFileName(String(note.title) || 'Untitled')
      let name = base, n = 2
      while (used.has(path.join(dir, name).toLowerCase())) name = `${base} (${n++})`
      used.add(path.join(dir, name).toLowerCase())
      const front = `---\ntitle: ${JSON.stringify(String(note.title))}\ntags: ${JSON.stringify(String(note.tags))}\npinned: ${note.pinned}\ncreated: ${note.created_at}\nupdated: ${note.updated_at}\n---\n\n`
      fs.writeFileSync(path.join(dir, name + '.md'), front + String(note.content), 'utf8')
    }
    return { ok: true, message: `Exported ${items.length} note${items.length === 1 ? '' : 's'} to ${out}` }
  })

  handle('data:export-tasks', async (format: unknown): Promise<ActionResult> => {
    if (format !== 'csv' && format !== 'json') throw new ValidationError('Invalid format')
    const win = getWin()
    const opts = {
      title: 'Export tasks',
      defaultPath: path.join(app.getPath('documents'), `MySpace-tasks-${stamp()}.${format}`),
      filters: [{ name: format.toUpperCase(), extensions: [format] }],
    }
    const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return { ok: false, canceled: true }
    const tasks = store.tasksForExport()
    const text = format === 'json'
      ? JSON.stringify(tasks, null, 2)
      : toCsv(tasks, ['title', 'description', 'priority', 'due_date', 'category', 'completed', 'completed_at', 'created_at'])
    fs.writeFileSync(r.filePath, text, 'utf8')
    return { ok: true, message: `Exported ${tasks.length} task${tasks.length === 1 ? '' : 's'} to ${r.filePath}` }
  })

  handle('data:clear', async (): Promise<ActionResult> => {
    const win = getWin()
    const msg = {
      type: 'warning' as const,
      buttons: ['Delete everything', 'Cancel'],
      defaultId: 1, cancelId: 1,
      title: 'Delete all data',
      message: 'Permanently delete all tasks, notes, events, habits, goals, study data and journal entries?',
      detail: 'A safety backup is saved automatically first.',
    }
    const c = win ? await dialog.showMessageBox(win, msg) : await dialog.showMessageBox(msg)
    if (c.response !== 0) return { ok: false, canceled: true }
    const safety = path.join(backupsDir, `before-clear-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
    store.backupTo(safety)
    store.clearAll()
    const done = { type: 'info' as const, message: 'All data deleted', detail: `A safety backup was saved to:\n${safety}` }
    if (win) await dialog.showMessageBox(win, done)
    win?.webContents.reload()
    return { ok: true, message: `All data deleted. A safety backup was saved to ${safety}` }
  })

  handle('shell:open-data-folder', async () => { await shell.openPath(app.getPath('userData')) })
  handle('shell:open-external', (url: unknown) => { if (typeof url === 'string') openExternalSafe(url) })
}
