import { CheckCircle2, CircleAlert, Info } from 'lucide-react'
import { useToasts } from '../lib/toast'
import { cx } from './ui'

export function Toasts() {
  const items = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-[60] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div
          key={t.id}
          className="anim-sheet flex max-w-sm items-center gap-2 rounded-xl border border-line bg-card-2 px-3.5 py-2.5 text-sm shadow-2xl shadow-black/50"
        >
          {t.kind === 'success' ? (
            <CheckCircle2 className="size-4 shrink-0 text-ok" />
          ) : t.kind === 'error' ? (
            <CircleAlert className="size-4 shrink-0 text-bad" />
          ) : (
            <Info className={cx('size-4 shrink-0 text-ink-2')} />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  )
}
