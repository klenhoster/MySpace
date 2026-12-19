import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { TABLES, SETTINGS_RULES, MIGRATIONS, LATEST_VERSION, type Col, type TableSpec } from './schema'

type Row = Record<string, unknown>
type Param = string | number | null

export class ValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'ValidationError' }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z?$/
const nowIso = () => new Date().toISOString()

function isRealDate(s: string): boolean {
  const d = new Date(s.slice(0, 10) + 'T00:00:00Z')
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s.slice(0, 10)
}

function spec(table: unknown): TableSpec {
  if (typeof table !== 'string' || !Object.prototype.hasOwnProperty.call(TABLES, table)) {
    throw new ValidationError('Unknown table')
  }
  return TABLES[table]
}

function checkValue(field: string, col: Col, v: unknown): Param {
  const label = field.replace(/_/g, ' ')
  if (v === null || v === undefined) {
    if (col.nullable) return null
    throw new ValidationError(`"${label}" cannot be empty`)
  }
  switch (col.type) {
    case 'text': {
      if (typeof v !== 'string') throw new ValidationError(`"${label}" must be text`)
      const s = col.max !== undefined && col.max <= 500 ? v.trim() : v
      if (col.required && !s.trim()) throw new ValidationError(`"${label}" is required`)
      if (col.max !== undefined && s.length > col.max) throw new ValidationError(`"${label}" is too long (max ${col.max} characters)`)
      if (col.oneOf && !col.oneOf.includes(s)) throw new ValidationError(`"${label}" has an invalid value`)
      return s
    }
    case 'int': {
      if (typeof v !== 'number' || !Number.isInteger(v)) throw new ValidationError(`"${label}" must be a whole number`)
      if (col.min !== undefined && v < col.min) throw new ValidationError(`"${label}" must be at least ${col.min}`)
      if (col.max !== undefined && v > col.max) throw new ValidationError(`"${label}" must be at most ${col.max}`)
      return v
    }
    case 'bool': {
      if (typeof v === 'boolean') return v ? 1 : 0
      if (v === 0 || v === 1) return v
      throw new ValidationError(`"${label}" must be true or false`)
    }
    case 'date': {
      if (typeof v !== 'string' || !DATE_RE.test(v) || !isRealDate(v)) throw new ValidationError(`"${label}" must be a valid date`)
      return v
    }
    case 'datetime': {
      if (typeof v !== 'string' || !DATETIME_RE.test(v) || !isRealDate(v)) throw new ValidationError(`"${label}" must be a valid date and time`)
      return v
    }
  }
}

function clean(table: string, data: unknown, partial: boolean): Row {
  const s = spec(table)
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new ValidationError('Invalid data')
  const out: Row = {}
  for (const [key, val] of Object.entries(data as Row)) {
    if (!Object.prototype.hasOwnProperty.call(s.cols, key)) throw new ValidationError(`Unknown field "${key}"`)
    out[key] = checkValue(key, s.cols[key], val)
  }
  if (!partial) {
    for (const [key, col] of Object.entries(s.cols)) {
      if (col.required && !(key in out)) throw new ValidationError(`"${key.replace(/_/g, ' ')}" is required`)
    }
  }
  return out
}

function friendly(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err)
  if (/FOREIGN KEY/i.test(msg)) throw new ValidationError('The related item no longer exists')
  if (/UNIQUE/i.test(msg)) throw new ValidationError('That item already exists')
  if (/CHECK constraint/i.test(msg)) throw new ValidationError('A value is not allowed')
  throw err
}

function openDb(file: string): DatabaseSync {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 3000')
  migrate(db, file)
  return db
}

function migrate(db: DatabaseSync, file: string): void {
  const current = Number((db.prepare('PRAGMA user_version').get() as Row).user_version)
  if (current > LATEST_VERSION) {
    db.close()
    throw new Error(`This database was created by a newer version of MySpace (schema v${current}). Please update the app.`)
  }
  const pending = MIGRATIONS.filter((m) => m.version > current)
  if (pending.length === 0) return
  if (current > 0) {
    // Existing user data: keep a safety copy before changing the schema.
    try { fs.copyFileSync(file, `${file}.before-v${LATEST_VERSION}.bak`) } catch { /* best effort */ }
  }
  for (const m of pending) {
    db.exec('BEGIN')
    try {
      db.exec(m.sql)
      db.exec(`PRAGMA user_version = ${m.version}`)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
}

/** Returns an error message if the file is not a usable MySpace database, otherwise null. */
export function checkBackupFile(file: string): string | null {
  try {
    const fd = fs.openSync(file, 'r')
    const head = Buffer.alloc(16)
    fs.readSync(fd, head, 0, 16, 0)
    fs.closeSync(fd)
    if (head.toString('utf8', 0, 15) !== 'SQLite format 3') return 'That file is not a SQLite database.'
    const db = new DatabaseSync(file, { readOnly: true })
    try {
      const ver = Number((db.prepare('PRAGMA user_version').get() as Row).user_version)
      if (ver < 1) return 'That database was not created by MySpace.'
      if (ver > LATEST_VERSION) return 'That backup is from a newer version of MySpace.'
      const check = (db.prepare('PRAGMA integrity_check').get() as Row).integrity_check
      if (check !== 'ok') return 'That backup file is damaged.'
      const need = Object.keys(TABLES).concat('settings')
      const have = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Row[]).map((r) => r.name)
      for (const t of need) if (!have.includes(t)) return 'That backup is missing some MySpace data.'
    } finally {
      db.close()
    }
    return null
  } catch {
    return 'That file could not be opened as a MySpace backup.'
  }
}

export class Store {
  db: DatabaseSync
  constructor(public readonly file: string) {
    this.db = openDb(file)
  }

  close(): void { try { this.db.close() } catch { /* already closed */ } }

  private hydrate(table: string, row: Row): Row {
    const s = TABLES[table]
    const out: Row = { ...row }
    for (const [k, c] of Object.entries(s.cols)) if (c.type === 'bool' && k in out) out[k] = out[k] === 1 || out[k] === true
    return out
  }

  list(table: unknown, filters?: unknown): Row[] {
    const s = spec(table)
    const t = table as string
    const where: string[] = []
    const params: Param[] = []
    if (filters !== undefined && filters !== null) {
      if (typeof filters !== 'object' || Array.isArray(filters)) throw new ValidationError('Invalid filters')
      for (const [k, v] of Object.entries(filters as Row)) {
        const col = k === 'id' ? ({ type: 'int' } as Col) : s.cols[k]
        if (!col || !Object.prototype.hasOwnProperty.call(k === 'id' ? { id: 1 } : s.cols, k)) throw new ValidationError(`Cannot filter by "${k}"`)
        if (v === null) where.push(`${k} IS NULL`)
        else { where.push(`${k} = ?`); params.push(checkValue(k, { ...col, nullable: true }, v)) }
      }
    }
    const sql = `SELECT * FROM ${t}${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY ${s.order}`
    return (this.db.prepare(sql).all(...params) as Row[]).map((r) => this.hydrate(t, r))
  }

  get(table: unknown, id: unknown): Row {
    spec(table)
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) throw new ValidationError('Invalid id')
    const row = this.db.prepare(`SELECT * FROM ${table as string} WHERE id = ?`).get(id) as Row | undefined
    if (!row) throw new ValidationError('That item no longer exists')
    return this.hydrate(table as string, row)
  }

  create(table: unknown, data: unknown): Row {
    const s = spec(table)
    const t = table as string
    const values = clean(t, data, false)
    if (t === 'tasks' && values.completed === 1) values.completed_at = nowIso()
    const keys = Object.keys(values)
    try {
      const sql = keys.length
        ? `INSERT INTO ${t} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`
        : `INSERT INTO ${t} DEFAULT VALUES`
      const res = this.db.prepare(sql).run(...(keys.map((k) => values[k]) as Param[]))
      void s
      return this.get(t, Number(res.lastInsertRowid))
    } catch (e) { return friendly(e) }
  }

  update(table: unknown, id: unknown, data: unknown): Row {
    const s = spec(table)
    const t = table as string
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) throw new ValidationError('Invalid id')
    const values = clean(t, data, true)
    if (t === 'tasks' && 'completed' in values) values.completed_at = values.completed === 1 ? nowIso() : null
    if (s.hasUpdatedAt && s.touch?.some((k) => k in values)) values.updated_at = nowIso()
    const keys = Object.keys(values)
    if (keys.length === 0) return this.get(t, id)
    try {
      const res = this.db.prepare(`UPDATE ${t} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
        .run(...(keys.map((k) => values[k]) as Param[]), id)
      if (Number(res.changes) === 0) throw new ValidationError('That item no longer exists')
      return this.get(t, id)
    } catch (e) { return friendly(e) }
  }

  remove(table: unknown, id: unknown): void {
    spec(table)
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) throw new ValidationError('Invalid id')
    this.db.prepare(`DELETE FROM ${table as string} WHERE id = ?`).run(id)
  }

  toggleHabit(habitId: unknown, date: unknown): boolean {
    if (typeof habitId !== 'number' || !Number.isInteger(habitId) || habitId < 1) throw new ValidationError('Invalid habit')
    checkValue('date', { type: 'date' }, date)
    const existing = this.db.prepare('SELECT id FROM habit_logs WHERE habit_id = ? AND date = ?').get(habitId, date as string) as Row | undefined
    if (existing) {
      this.db.prepare('DELETE FROM habit_logs WHERE id = ?').run(Number(existing.id))
      return false
    }
    try {
      this.db.prepare('INSERT INTO habit_logs (habit_id, date) VALUES (?, ?)').run(habitId, date as string)
    } catch (e) { friendly(e) }
    return true
  }

  getSettings(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [k, r] of Object.entries(SETTINGS_RULES)) out[k] = r.default
    for (const row of this.db.prepare('SELECT key, value FROM settings').all() as Row[]) {
      if (Object.prototype.hasOwnProperty.call(SETTINGS_RULES, String(row.key))) out[String(row.key)] = String(row.value)
    }
    return out
  }

  setSetting(key: unknown, value: unknown): Record<string, string> {
    if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(SETTINGS_RULES, key)) throw new ValidationError('Unknown setting')
    if (typeof value !== 'string') throw new ValidationError('Invalid setting value')
    const r = SETTINGS_RULES[key]
    if (r.oneOf && !r.oneOf.includes(value)) throw new ValidationError('Invalid setting value')
    if (r.max !== undefined && value.length > r.max) throw new ValidationError('That value is too long')
    if (r.numeric) {
      const n = Number(value)
      if (!Number.isFinite(n) || n < r.numeric[0] || n > r.numeric[1]) throw new ValidationError(`Enter a number between ${r.numeric[0]} and ${r.numeric[1]}`)
    }
    this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value.trim())
    return this.getSettings()
  }

  backupTo(dest: string): void {
    if (fs.existsSync(dest)) fs.unlinkSync(dest)
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    this.db.prepare('VACUUM INTO ?').run(dest)
  }

  /** Replaces the live database with a validated backup file. A safety copy of the current data is kept. */
  restoreFrom(src: string, safetyDir: string): string {
    const safety = path.join(safetyDir, `before-restore-${new Date().toISOString().replace(/[:.]/g, '-')}.db`)
    this.backupTo(safety)
    this.db.close()
    try {
      fs.copyFileSync(src, this.file)
      for (const ext of ['-wal', '-shm', '-journal']) fs.rmSync(this.file + ext, { force: true })
      this.db = openDb(this.file)
    } catch (e) {
      fs.copyFileSync(safety, this.file)
      this.db = openDb(this.file)
      throw e
    }
    return safety
  }

  clearAll(): void {
    this.db.exec('BEGIN')
    try {
      for (const t of Object.keys(TABLES)) this.db.exec(`DELETE FROM ${t}`)
      this.db.exec("DELETE FROM sqlite_sequence WHERE name != 'settings'")
      this.db.exec('COMMIT')
    } catch (e) { this.db.exec('ROLLBACK'); throw e }
  }

  tasksForExport(): Row[] { return this.list('tasks') }

  notesForExport(): { note: Row; folder: string }[] {
    const folders = new Map(this.list('folders').map((f) => [f.id as number, String(f.name)]))
    return this.list('notes').map((n) => ({ note: n, folder: n.folder_id ? folders.get(n.folder_id as number) ?? '' : '' }))
  }
}

export function toCsv(rows: Row[], columns: string[]): string {
  const esc = (v: unknown): string => {
    let s = v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s // stop spreadsheet formula injection
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '\uFEFF' + [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\r\n') + '\r\n'
}

export function safeFileName(name: string, fallback = 'Untitled'): string {
  let s = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 80)
  if (!s) s = fallback
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(s)) s = '_' + s
  return s
}
