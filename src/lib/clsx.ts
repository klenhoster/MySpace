export type ClassValue = string | number | false | null | undefined | ClassValue[]
export function clsx(...v: ClassValue[]): string {
  const out: string[] = []
  for (const x of v) {
    if (!x) continue
    if (Array.isArray(x)) { const s = clsx(...x); if (s) out.push(s) } else out.push(String(x))
  }
  return out.join(' ')
}
