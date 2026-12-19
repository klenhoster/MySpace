import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { Button, Modal } from './ui'
import { cn } from '../lib/utils'

/* ---------- Toasts ---------- */
type Kind = 'success' | 'error' | 'info'
interface ToastItem { id: number; text: string; kind: Kind }
const ToastCtx = createContext<(text: string, kind?: Kind) => void>(() => undefined)
export const useToast = () => useContext(ToastCtx)

/* ---------- Confirm dialogs ---------- */
interface ConfirmOpts { title: string; message?: string; confirmText?: string; danger?: boolean }
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false)
export const useConfirm = () => useContext(ConfirmCtx)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [dlg, setDlg] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)
  const nextId = useRef(1)

  const toast = useCallback((text: string, kind: Kind = 'success') => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, text, kind }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3200)
  }, [])

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDlg({ ...o, resolve })), [])
  const close = (v: boolean) => { dlg?.resolve(v); setDlg(null) }

  return (
    <ToastCtx.Provider value={toast}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        {dlg && (
          <Modal title={dlg.title} onClose={() => close(false)}
            footer={<><Button onClick={() => close(false)}>Cancel</Button><Button variant={dlg.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>{dlg.confirmText ?? 'Confirm'}</Button></>}>
            {dlg.message && <p className="text-muted">{dlg.message}</p>}
          </Modal>
        )}
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
          {toasts.map((t) => (
            <div key={t.id} className={cn('anim-pop pointer-events-auto flex max-w-lg items-center gap-2 rounded-xl border border-line/70 bg-surface px-4 py-2.5 shadow-pop', t.kind === 'error' && 'text-danger')}>
              {t.kind === 'success' ? <CheckCircle2 size={16} className="shrink-0 text-success" /> : t.kind === 'error' ? <AlertTriangle size={16} className="shrink-0" /> : <Info size={16} className="shrink-0 text-accent" />}
              <span className="selectable text-[13px]">{t.text}</span>
            </div>
          ))}
        </div>
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  )
}
