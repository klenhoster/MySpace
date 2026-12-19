import { useCallback, useEffect, useState } from 'react'
import type { TableMap, TableName } from '../../shared/types'
import { api } from '../lib/api'
import { emitChange } from '../lib/utils'

/** Loads a whole table and keeps it fresh whenever any part of the app changes data. */
export function useTable<T extends TableName>(table: T) {
  const [rows, setRows] = useState<TableMap[T][]>([])
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    try { setRows(await api.list(table)) } finally { setLoading(false) }
  }, [table])

  useEffect(() => {
    void reload()
    const h = () => { void reload() }
    window.addEventListener('myspace:data', h)
    return () => window.removeEventListener('myspace:data', h)
  }, [reload])

  const create = useCallback(async (data: Partial<TableMap[T]>) => { const r = await api.create(table, data); emitChange(); return r }, [table])
  const update = useCallback(async (id: number, data: Partial<TableMap[T]>) => { const r = await api.update(table, id, data); emitChange(); return r }, [table])
  const remove = useCallback(async (id: number) => { await api.remove(table, id); emitChange() }, [table])

  return { rows, loading, reload, create, update, remove }
}
