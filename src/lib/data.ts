import type { TableMap, TableName } from '../../shared/types'
import { api } from './api'
import { emitChange } from './utils'

/** Write helpers: save to SQLite, then tell every screen to refresh. */
export const db = {
  async create<T extends TableName>(t: T, d: Partial<TableMap[T]>) { const r = await api.create(t, d); emitChange(); return r },
  async update<T extends TableName>(t: T, id: number, d: Partial<TableMap[T]>) { const r = await api.update(t, id, d); emitChange(); return r },
  async remove(t: TableName, id: number) { await api.remove(t, id); emitChange() },
}
