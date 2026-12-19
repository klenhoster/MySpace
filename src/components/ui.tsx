import { forwardRef, useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Check, Search, X, type LucideIcon } from 'lucide-react'
import { cn, COLOR_NAMES, colorHex } from '../lib/utils'

/* ---------- Buttons ---------- */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: 'sm' | 'md'; icon?: LucideIcon }
export function Button({ variant = 'secondary', size = 'md', icon: Icon, className, children, type = 'button', ...p }: BtnProps) {
  const styles: Record<Variant, string> = {
    primary: 'bg-accent text-white hover:brightness-110 active:brightness-95 shadow-sm',
    secondary: 'bg-surface2 text-ink hover:bg-line active:brightness-95',
    ghost: 'text-muted hover:bg-surface2 hover:text-ink',
    danger: 'bg-danger/10 text-danger hover:bg-danger/20',
  }
  return (
    <button type={type} {...p} className={cn('inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap', size === 'sm' ? 'px-2.5 py-1 text-[13px]' : 'px-3.5 py-1.5', styles[variant], className)}>
      {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2.2} />}
      {children}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className, size = 16, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; size?: number }) {
  return (
    <button type="button" aria-label={label} title={label} {...p} className={cn('inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface2 hover:text-ink disabled:opacity-40', className)}>
      <Icon size={size} />
    </button>
  )
}

/* ---------- Form controls ---------- */
const fieldCls = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted/70 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25'
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} {...p} className={cn(fieldCls, className)} />)
Input.displayName = 'Input'
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} {...p} className={cn(fieldCls, 'resize-none', className)} />)
Textarea.displayName = 'Textarea'
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cn(fieldCls, 'pr-8', className)}>{children}</select>
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string | null; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-[12px] font-medium text-muted">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[12px] text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-[12px] text-danger">{error}</span>}
    </label>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(fieldCls, 'py-1.5 pl-8 pr-7')} />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"><X size={14} /></button>}
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange, className }: { options: { value: T; label: string; icon?: LucideIcon }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-lg bg-surface2 p-0.5', className)} role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
          className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-medium transition', o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          {o.icon && <o.icon size={14} />}{o.label}
        </button>
      ))}
    </div>
  )
}

export function Checkbox({ checked, onChange, color, label }: { checked: boolean; onChange: (v: boolean) => void; color?: string; label?: string }) {
  const c = color ?? 'rgb(var(--accent))'
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label ?? 'Toggle'} onClick={(e) => { e.stopPropagation(); onChange(!checked) }}
      className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition active:scale-90"
      style={{ borderColor: checked ? c : 'rgb(var(--muted) / 0.6)', background: checked ? c : 'transparent' }}>
      {checked && <Check size={12} strokeWidth={3.5} className="text-white anim-pop" />}
    </button>
  )
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex gap-2" role="radiogroup" aria-label="Color">
      {COLOR_NAMES.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} onClick={() => onChange(c)}
          className={cn('h-6 w-6 rounded-full transition hover:scale-110', value === c && 'ring-2 ring-offset-2 ring-offset-surface')}
          style={{ background: colorHex(c), ['--tw-ring-color' as string]: colorHex(c) }} />
      ))}
    </div>
  )
}

/* ---------- Layout ---------- */
export function Card({ className, children, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn('rounded-xl2 border border-line/70 bg-surface p-5 shadow-card', className)}>{children}</div>
}

export function CardTitle({ children, action, icon: Icon }: { children: ReactNode; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">{Icon && <Icon size={15} />}{children}</h3>
      {action}
    </div>
  )
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className="h-full overflow-y-auto"><div className={cn('mx-auto px-8 pb-10 pt-4', wide ? 'max-w-[1400px]' : 'max-w-6xl')}>{children}</div></div>
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-muted">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">{actions}</div>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action, compact }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-6' : 'py-14')}>
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface2 text-muted"><Icon size={22} /></div>
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[13px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ProgressBar({ value, color, className }: { value: number; color?: string; className?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-surface2', className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${v}%`, background: color ?? 'rgb(var(--accent))' }} />
    </div>
  )
}

export function Ring({ value, size = 56, stroke = 6, color, children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface2))" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? 'rgb(var(--accent))'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, value)) / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold">{children}</div>
    </div>
  )
}

export function Badge({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium', !color && 'bg-surface2 text-muted', className)}
      style={color ? { background: color + '22', color } : undefined}>{children}</span>
  )
}

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: colorHex(color) }} />
}

export function StatCard({ icon: Icon, label, value, sub, color }: { icon: LucideIcon; label: string; value: ReactNode; sub?: ReactNode; color: string }) {
  return (
    <Card className="flex items-center gap-4 !p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: color + '1f', color }}><Icon size={22} /></div>
      <div className="min-w-0">
        <div className="text-[12px] font-medium text-muted">{label}</div>
        <div className="text-[22px] font-bold leading-tight">{value}</div>
        {sub && <div className="truncate text-[12px] text-muted">{sub}</div>}
      </div>
    </Card>
  )
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const id = useId()
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[3px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby={id} className={cn('anim-pop flex max-h-full w-full flex-col rounded-2xl border border-line/70 bg-surface shadow-pop', wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 id={id} className="text-[17px] font-semibold">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="space-y-3.5 overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line/70 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}
