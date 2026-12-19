import { contextBridge, ipcRenderer } from 'electron'
import type { MySpaceApi } from '../shared/types'

// Only these named functions are exposed to the web page. There is no raw database or Node access.
async function call<T>(channel: string, ...args: unknown[]): Promise<T> {
  try {
    return (await ipcRenderer.invoke(channel, ...args)) as T
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(msg.replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, ''))
  }
}

const api: MySpaceApi = {
  list: (table, filters) => call('db:list', table, filters),
  create: (table, data) => call('db:create', table, data),
  update: (table, id, data) => call('db:update', table, id, data),
  remove: (table, id) => call('db:remove', table, id),
  toggleHabit: (habitId, date) => call('habits:toggle', habitId, date),
  getSettings: () => call('settings:get'),
  setSetting: (key, value) => call('settings:set', key, value),
  setTitleBarTheme: (dark) => call('window:titlebar', dark),
  appInfo: () => call('app:info'),
  backup: () => call('data:backup'),
  restore: () => call('data:restore'),
  exportNotes: () => call('data:export-notes'),
  exportTasks: (format) => call('data:export-tasks', format),
  clearAll: () => call('data:clear'),
  openDataFolder: () => call('shell:open-data-folder'),
  openExternal: (url) => call('shell:open-external', url),
}

contextBridge.exposeInMainWorld('api', api)
