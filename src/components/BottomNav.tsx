import { Dumbbell, Lightbulb, ListChecks, Salad, Sun } from 'lucide-react'
import { useApp, type Tab } from '../context/AppContext'
import { cx } from './ui'
import { haptic } from '../lib/delight'

const TABS: { id: Tab; label: string; icon: typeof Sun }[] = [
  { id: 'today', label: 'Bugün', icon: Sun },
  { id: 'routine', label: 'Rutin', icon: ListChecks },
  { id: 'workout', label: 'Antrenman', icon: Dumbbell },
  { id: 'nutrition', label: 'Beslenme', icon: Salad },
  { id: 'culture', label: 'Kültür', icon: Lightbulb },
]

export function BottomNav() {
  const { tab, setTab } = useApp()
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              onClick={() => (haptic(6), setTab(id))}
              className={cx(
                'flex h-[64px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition active:scale-95',
                active ? 'text-ink' : 'text-ink-3 hover:text-ink-2',
              )}
            >
              <span
                className={cx(
                  'flex h-8 w-12 items-center justify-center rounded-full transition-all duration-300',
                  active ? 'bg-card-2 shadow-[inset_0_0_0_1px_#2E2E34]' : 'bg-transparent',
                )}
              >
                <Icon className={cx('size-[20px] transition-transform duration-300', active && 'scale-105')} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              {label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
