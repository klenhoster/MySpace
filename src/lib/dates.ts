import { addDays, endOfMonth, endOfWeek, format, isSameDay, parse, startOfMonth, startOfWeek, differenceInCalendarDays } from 'date-fns'

export type WeekStart = 0 | 1
export const ymd = (d: Date): string => format(d, 'yyyy-MM-dd')
export const todayStr = (): string => ymd(new Date())
export const parseYmd = (s: string): Date => parse(s, 'yyyy-MM-dd', new Date())
export const dtLocal = (d: Date): string => format(d, "yyyy-MM-dd'T'HH:mm")
export const parseDt = (s: string): Date => new Date(s.length === 10 ? s + 'T00:00' : s)
export const fmtTime = (d: Date): string => format(d, 'h:mm a')
export const sameDay = isSameDay

export function relDay(s: string): string {
  const diff = differenceInCalendarDays(parseYmd(s), new Date())
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return format(parseYmd(s), parseYmd(s).getFullYear() === new Date().getFullYear() ? 'EEE, MMM d' : 'MMM d, yyyy')
}

export function daysLeft(s: string): number { return differenceInCalendarDays(parseYmd(s), new Date()) }

export function weekDays(base: Date, ws: WeekStart): Date[] {
  const start = startOfWeek(base, { weekStartsOn: ws })
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function monthGrid(base: Date, ws: WeekStart): Date[] {
  const start = startOfWeek(startOfMonth(base), { weekStartsOn: ws })
  const end = endOfWeek(endOfMonth(base), { weekStartsOn: ws })
  const out: Date[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
  return out
}

export const lastNDays = (n: number): Date[] => Array.from({ length: n }, (_, i) => addDays(new Date(), i - (n - 1)))
export { addDays, format, startOfMonth, endOfMonth }
