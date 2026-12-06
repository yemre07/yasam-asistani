import { forwardRef, useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Card({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-2xl border border-line bg-card', className)} {...rest}>
      {children}
    </div>
  )
}

export function CardHeader({ icon, title, right, className }: { icon?: ReactNode; title: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-center justify-between gap-3 px-4 pt-4 pb-2', className)}>
      <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium tracking-wide text-ink-2">
        {icon && <span className="text-ink-3 [&>svg]:size-4">{icon}</span>}
        <span className="truncate">{title}</span>
      </div>
      {right}
    </div>
  )
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' }>(
  function Button({ variant = 'secondary', size = 'md', className, ...rest }, ref) {
    return (
      <button
        ref={ref}
        className={cx(
          'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background,opacity,transform] active:scale-[.98] disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-4',
          size === 'md' ? 'h-11 px-4 text-sm' : 'h-8 px-3 text-[13px]',
          variant === 'primary' && 'bg-accent text-bg hover:bg-white',
          variant === 'secondary' && 'border border-line bg-card-2 text-ink hover:bg-[#2a2a2f]',
          variant === 'ghost' && 'text-ink-2 hover:bg-card-2 hover:text-ink',
          variant === 'danger' && 'border border-line bg-card-2 text-bad hover:bg-[#2a1f22]',
          className,
        )}
        {...rest}
      />
    )
  },
)

export function IconButton({ className, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-2 transition hover:bg-card-2 hover:text-ink active:scale-95 disabled:opacity-40 [&>svg]:size-[18px]',
        className,
      )}
      {...rest}
    />
  )
}

export const inputCls =
  'w-full rounded-xl border border-line bg-card-2 px-3.5 text-[15px] text-ink placeholder:text-ink-3 outline-none transition focus:border-[#4a4a52] focus:bg-[#25252a]'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputCls, 'h-11', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx(inputCls, 'min-h-[84px] resize-none py-3 leading-relaxed', className)} {...rest} />
})

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-3">{hint}</span>}
    </label>
  )
}

export function Chip({ active, children, className, tone = 'accent', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; tone?: 'accent' | 'ok' | 'warn' }) {
  const activeCls =
    tone === 'ok' ? 'border-ok/40 bg-ok/12 text-ok' : tone === 'warn' ? 'border-warn/40 bg-warn/10 text-warn' : 'border-accent bg-accent text-bg'
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition active:scale-95 [&>svg]:size-3.5',
        active ? activeCls : 'border-line bg-card-2 text-ink-2 hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex rounded-xl border border-line bg-card-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'h-9 flex-1 rounded-lg text-sm font-medium transition',
            value === o.value ? 'bg-accent text-bg' : 'text-ink-2 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="anim-fade absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="anim-sheet pb-safe relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-card sm:rounded-3xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-base font-semibold">{title}</h2>
          <IconButton label="Kapat" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Empty({ icon, text, children }: { icon?: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
      {icon && <div className="text-ink-3 [&>svg]:size-6">{icon}</div>}
      <p className="text-sm text-ink-2">{text}</p>
      {children}
    </div>
  )
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'ok' | 'bad' }) {
  return (
    <div className="rounded-xl border border-line bg-card-2 px-3 py-2.5">
      <div className="text-[11px] font-medium tracking-wide text-ink-3 uppercase">{label}</div>
      <div className={cx('mt-0.5 text-lg font-semibold tabular-nums', tone === 'ok' && 'text-ok', tone === 'bad' && 'text-bad')}>{value}</div>
      {sub && <div className="text-xs text-ink-3">{sub}</div>}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block size-4 animate-spin rounded-full border-2 border-ink-3 border-t-ink', className)} />
}
