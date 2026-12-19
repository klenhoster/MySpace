import { clsx, type ClassValue } from './clsx'
export const cn = (...v: ClassValue[]): string => clsx(...v)

export const COLOR_NAMES = ['blue', 'green', 'orange', 'red', 'purple', 'pink', 'teal', 'gray'] as const
const HEX: Record<string, string> = {
  blue: '#0a84ff', green: '#30d158', orange: '#ff9f0a', red: '#ff453a',
  purple: '#bf5af2', pink: '#ff375f', teal: '#40c8e0', gray: '#8e8e93',
}
export const colorHex = (name: string): string => HEX[name] ?? HEX.blue

export const emitChange = (): void => { window.dispatchEvent(new Event('myspace:data')) }

export const parseTags = (s: string): string[] => s.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean)

export function wordCount(text: string): number {
  const m = text.trim().match(/\S+/g)
  return m ? m.length : 0
}

export const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export const hoursLabel = (minutes: number): string => {
  const h = Math.floor(minutes / 60), m = minutes % 60
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`
}

export const pct = (a: number, b: number): number => (b <= 0 ? 0 : Math.round((a / b) * 100))
