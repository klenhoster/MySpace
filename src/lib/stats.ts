import { addDays, differenceInCalendarDays, max as maxDate } from 'date-fns'
import type { Habit, HabitLog } from '../../shared/types'
import { parseYmd, ymd } from './dates'

export function habitDates(logs: HabitLog[]): Map<number, Set<string>> {
  const m = new Map<number, Set<string>>()
  for (const l of logs) { if (!m.has(l.habit_id)) m.set(l.habit_id, new Set()); m.get(l.habit_id)!.add(l.date) }
  return m
}

export function streaks(dates: Set<string> | undefined): { current: number; best: number } {
  if (!dates || dates.size === 0) return { current: 0, best: 0 }
  let current = 0
  let d = new Date()
  if (!dates.has(ymd(d))) d = addDays(d, -1)
  while (dates.has(ymd(d))) { current++; d = addDays(d, -1) }
  let best = 0, run = 0, prev: Date | null = null
  for (const s of [...dates].sort()) {
    const dt = parseYmd(s)
    run = prev && differenceInCalendarDays(dt, prev) === 1 ? run + 1 : 1
    best = Math.max(best, run); prev = dt
  }
  return { current, best }
}

/** Percent of (habit, day) pairs completed between from..to (inclusive, capped at today, ignoring days before a habit existed). */
export function completionRate(habits: Habit[], dates: Map<number, Set<string>>, from: Date, to: Date): number {
  const end = to > new Date() ? new Date() : to
  let done = 0, possible = 0
  for (const h of habits) {
    const created = new Date(h.created_at)
    const start = maxDate([from, new Date(created.getFullYear(), created.getMonth(), created.getDate())])
    const set = dates.get(h.id)
    for (let d = start; differenceInCalendarDays(end, d) >= 0; d = addDays(d, 1)) { possible++; if (set?.has(ymd(d))) done++ }
  }
  return possible === 0 ? 0 : Math.round((done / possible) * 100)
}
