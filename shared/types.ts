// Types shared between the Electron main process and the React UI.

export type TableName =
  | 'folders' | 'notes' | 'tasks' | 'events' | 'habits' | 'habit_logs'
  | 'goals' | 'milestones' | 'study_subjects' | 'study_items'
  | 'study_sessions' | 'study_refs' | 'journal'

export type Priority = 'low' | 'medium' | 'high'
export type Mood = 'great' | 'good' | 'okay' | 'low' | 'bad'
export type StudyKind = 'room' | 'course' | 'lesson' | 'milestone'
export type StudyStatus = 'todo' | 'in_progress' | 'done'
export type RefKind = 'note' | 'command' | 'tool'

interface Base { id: number; created_at: string }

export interface Folder extends Base { name: string }
export interface Note extends Base {
  title: string; content: string; folder_id: number | null; pinned: boolean
  tags: string; updated_at: string; last_opened_at: string | null
}
export interface Task extends Base {
  title: string; description: string; priority: Priority; due_date: string | null
  category: string; completed: boolean; completed_at: string | null
}
export interface EventItem extends Base {
  title: string; description: string; start_at: string; end_at: string
  all_day: boolean; color: string
}
export interface Habit extends Base { name: string; color: string; archived: boolean }
export interface HabitLog extends Base { habit_id: number; date: string }
export interface Goal extends Base {
  title: string; description: string; category: string; deadline: string | null; completed: boolean
}
export interface Milestone extends Base { goal_id: number; title: string; done: boolean }
export interface StudySubject extends Base { name: string; color: string }
export interface StudyItem extends Base {
  subject_id: number | null; kind: StudyKind; title: string; status: StudyStatus; url: string; notes: string
}
export interface StudySession extends Base { subject_id: number | null; date: string; minutes: number; note: string }
export interface StudyRef extends Base {
  kind: RefKind; title: string; content: string; category: string; tags: string; url: string
}
export interface JournalEntry extends Base {
  date: string; mood: Mood; title: string; content: string; updated_at: string
}

export interface TableMap {
  folders: Folder; notes: Note; tasks: Task; events: EventItem; habits: Habit
  habit_logs: HabitLog; goals: Goal; milestones: Milestone; study_subjects: StudySubject
  study_items: StudyItem; study_sessions: StudySession; study_refs: StudyRef; journal: JournalEntry
}

export interface Settings {
  theme: 'light' | 'dark' | 'system'
  userName: string
  weekStart: '0' | '1'
  weeklyStudyGoal: string
}

export interface AppInfo {
  name: string; version: string; electron: string; node: string; chrome: string
  dataPath: string; dbPath: string; platform: string
}

export interface ActionResult { ok: boolean; message?: string; canceled?: boolean }

export interface MySpaceApi {
  list<T extends TableName>(table: T, filters?: Record<string, string | number | boolean | null>): Promise<TableMap[T][]>
  create<T extends TableName>(table: T, data: Partial<TableMap[T]>): Promise<TableMap[T]>
  update<T extends TableName>(table: T, id: number, data: Partial<TableMap[T]>): Promise<TableMap[T]>
  remove(table: TableName, id: number): Promise<void>
  toggleHabit(habitId: number, date: string): Promise<boolean>
  getSettings(): Promise<Settings>
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<Settings>
  setTitleBarTheme(dark: boolean): Promise<void>
  appInfo(): Promise<AppInfo>
  backup(): Promise<ActionResult>
  restore(): Promise<ActionResult>
  exportNotes(): Promise<ActionResult>
  exportTasks(format: 'csv' | 'json'): Promise<ActionResult>
  clearAll(): Promise<ActionResult>
  openDataFolder(): Promise<void>
  openExternal(url: string): Promise<void>
}
