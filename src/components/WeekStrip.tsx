import { DAY_SHORT, fmt, weekDays } from '../lib/dates'
import { useApp } from '../context/AppContext'
import { cx } from './ui'
import { haptic } from '../lib/delight'
import type { ISODate } from '../lib/types'

/** Yalnızca seçili haftanın 7 günü (Pzt–Paz). Nokta = o gün için kayıt var. */
export function WeekStrip({ marks }: { marks?: Set<ISODate> }) {
  const { selectedDate, setSelectedDate, today } = useApp()
  const days = weekDays(selectedDate)
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((d, i) => {
        const selected = d === selectedDate
        const isToday = d === today
        const future = d > today
        return (
          <button
            key={d}
            onClick={() => (haptic(5), setSelectedDate(d))}
            className={cx(
              'relative flex h-[60px] flex-col items-center justify-center gap-0.5 rounded-xl border transition active:scale-95',
              selected ? 'border-accent bg-accent text-bg' : 'border-line bg-card hover:bg-card-2',
              future && !selected && 'opacity-50',
            )}
          >
            <span className={cx('text-[11px] font-medium', selected ? 'text-bg/70' : 'text-ink-3')}>{DAY_SHORT[i]}</span>
            <span className={cx('text-[17px] font-semibold tabular-nums', !selected && isToday && 'text-ok')}>{fmt(d, 'd')}</span>
            <span
              className={cx(
                'absolute bottom-1.5 size-1 rounded-full',
                marks?.has(d) ? (selected ? 'bg-bg/60' : 'bg-ok') : 'bg-transparent',
              )}
            />
          </button>
        )
      })}
    </div>
  )
}
