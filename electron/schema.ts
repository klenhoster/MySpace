// Database schema (migrations) and the validation rules used for every write.
export type ColType = 'text' | 'int' | 'bool' | 'date' | 'datetime'
export interface Col {
  type: ColType
  required?: boolean
  nullable?: boolean
  max?: number
  min?: number
  oneOf?: readonly string[]
}
export interface TableSpec {
  cols: Record<string, Col>
  order: string
  /** columns that bump updated_at when changed */
  touch?: string[]
  hasUpdatedAt?: boolean
}

const COLORS = ['blue', 'green', 'orange', 'red', 'purple', 'pink', 'teal', 'gray'] as const

export const TABLES: Record<string, TableSpec> = {
  folders: {
    order: 'name COLLATE NOCASE ASC',
    cols: { name: { type: 'text', required: true, max: 80 } },
  },
  notes: {
    order: 'pinned DESC, updated_at DESC',
    hasUpdatedAt: true,
    touch: ['title', 'content', 'tags'],
    cols: {
      title: { type: 'text', max: 200 },
      content: { type: 'text', max: 3_000_000 },
      folder_id: { type: 'int', nullable: true },
      pinned: { type: 'bool' },
      tags: { type: 'text', max: 500 },
      last_opened_at: { type: 'datetime', nullable: true },
    },
  },
  tasks: {
    order: 'completed ASC, due_date IS NULL, due_date ASC, id DESC',
    cols: {
      title: { type: 'text', required: true, max: 200 },
      description: { type: 'text', max: 5000 },
      priority: { type: 'text', oneOf: ['low', 'medium', 'high'] },
      due_date: { type: 'date', nullable: true },
      category: { type: 'text', max: 60 },
      completed: { type: 'bool' },
    },
  },
  events: {
    order: 'start_at ASC',
    cols: {
      title: { type: 'text', required: true, max: 200 },
      description: { type: 'text', max: 5000 },
      start_at: { type: 'datetime', required: true },
      end_at: { type: 'datetime', required: true },
      all_day: { type: 'bool' },
      color: { type: 'text', oneOf: COLORS },
    },
  },
  habits: {
    order: 'id ASC',
    cols: {
      name: { type: 'text', required: true, max: 80 },
      color: { type: 'text', oneOf: COLORS },
      archived: { type: 'bool' },
    },
  },
  habit_logs: {
    order: 'date ASC',
    cols: { habit_id: { type: 'int', required: true }, date: { type: 'date', required: true } },
  },
  goals: {
    order: 'completed ASC, deadline IS NULL, deadline ASC, id DESC',
    cols: {
      title: { type: 'text', required: true, max: 200 },
      description: { type: 'text', max: 5000 },
      category: { type: 'text', max: 60 },
      deadline: { type: 'date', nullable: true },
      completed: { type: 'bool' },
    },
  },
  milestones: {
    order: 'id ASC',
    cols: {
      goal_id: { type: 'int', required: true },
      title: { type: 'text', required: true, max: 200 },
      done: { type: 'bool' },
    },
  },
  study_subjects: {
    order: 'name COLLATE NOCASE ASC',
    cols: {
      name: { type: 'text', required: true, max: 80 },
      color: { type: 'text', oneOf: COLORS },
    },
  },
  study_items: {
    order: 'id ASC',
    cols: {
      subject_id: { type: 'int', nullable: true },
      kind: { type: 'text', required: true, oneOf: ['room', 'course', 'lesson', 'milestone'] },
      title: { type: 'text', required: true, max: 200 },
      status: { type: 'text', oneOf: ['todo', 'in_progress', 'done'] },
      url: { type: 'text', max: 500 },
      notes: { type: 'text', max: 5000 },
    },
  },
  study_sessions: {
    order: 'date DESC, id DESC',
    cols: {
      subject_id: { type: 'int', nullable: true },
      date: { type: 'date', required: true },
      minutes: { type: 'int', required: true, min: 1, max: 1440 },
      note: { type: 'text', max: 1000 },
    },
  },
  study_refs: {
    order: 'title COLLATE NOCASE ASC',
    cols: {
      kind: { type: 'text', required: true, oneOf: ['note', 'command', 'tool'] },
      title: { type: 'text', required: true, max: 200 },
      content: { type: 'text', max: 100_000 },
      category: { type: 'text', max: 60 },
      tags: { type: 'text', max: 300 },
      url: { type: 'text', max: 500 },
    },
  },
  journal: {
    order: 'date DESC, id DESC',
    hasUpdatedAt: true,
    touch: ['title', 'content', 'mood', 'date'],
    cols: {
      date: { type: 'date', required: true },
      mood: { type: 'text', oneOf: ['great', 'good', 'okay', 'low', 'bad'] },
      title: { type: 'text', max: 200 },
      content: { type: 'text', max: 1_000_000 },
    },
  },
}

export const SETTINGS_RULES: Record<string, { oneOf?: readonly string[]; max?: number; numeric?: [number, number]; default: string }> = {
  theme: { oneOf: ['light', 'dark', 'system'], default: 'system' },
  userName: { max: 40, default: '' },
  weekStart: { oneOf: ['0', '1'], default: '1' },
  weeklyStudyGoal: { numeric: [0, 168], default: '10' },
}

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"

/** Ordered list of migrations. Never edit an old one - add a new one at the end. */
export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
CREATE TABLE folders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  tags TEXT NOT NULL DEFAULT '',
  last_opened_at TEXT,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  updated_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX idx_notes_folder ON notes(folder_id);
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  due_date TEXT,
  category TEXT NOT NULL DEFAULT '',
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX idx_tasks_due ON tasks(due_date);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  all_day INTEGER NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT 'blue',
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX idx_events_start ON events(start_at);
CREATE TABLE habits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'green',
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE habit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  UNIQUE (habit_id, date)
);
CREATE TABLE goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE milestones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE study_subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'blue',
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE study_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER REFERENCES study_subjects(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('room','course','lesson','milestone')),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','done')),
  url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE study_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER REFERENCES study_subjects(id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  minutes INTEGER NOT NULL CHECK (minutes > 0),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE study_refs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('note','command','tool')),
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE TABLE journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  mood TEXT NOT NULL DEFAULT 'okay' CHECK (mood IN ('great','good','okay','low','bad')),
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (${NOW}),
  updated_at TEXT NOT NULL DEFAULT (${NOW})
);
CREATE INDEX idx_journal_date ON journal(date);
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);`,
  },
]

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version
