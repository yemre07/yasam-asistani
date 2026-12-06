import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { todayISO, weekStartISO } from '../lib/dates'
import type { ISODate } from '../lib/types'

export type Tab = 'today' | 'routine' | 'workout' | 'nutrition' | 'culture'
const TABS: Tab[] = ['today', 'routine', 'workout', 'nutrition', 'culture']

interface AppState {
  tab: Tab
  setTab: (t: Tab) => void
  today: ISODate
  selectedDate: ISODate
  setSelectedDate: (d: ISODate) => void
  /** Seçili tarih aktif haftanın dışında mı? */
  isArchive: boolean
  backToActiveWeek: () => void
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [tab, setTabState] = useState<Tab>(() => {
    const saved = localStorage.getItem('tab') as Tab
    return TABS.includes(saved) ? saved : 'today'
  })
  const [today, setToday] = useState(todayISO)
  const [selectedDate, setSelectedDate] = useState(todayISO)
  const todayRef = useRef(today)

  const setTab = useCallback((t: Tab) => {
    setTabState(t)
    localStorage.setItem('tab', t)
    window.scrollTo({ top: 0 })
  }, [])

  // Gün / hafta değişimini yakala (uygulama açık kalsa veya uykudan dönse bile)
  useEffect(() => {
    const check = () => {
      const now = todayISO()
      const prev = todayRef.current
      if (prev === now) return
      todayRef.current = now
      setToday(now)
      // Aktif haftadaysak seçili günü bugüne taşı → yeni hafta temiz açılır
      setSelectedDate((sel) => (weekStartISO(sel) === weekStartISO(prev) ? now : sel))
    }
    const id = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [])

  const isArchive = weekStartISO(selectedDate) !== weekStartISO(today)
  const backToActiveWeek = useCallback(() => setSelectedDate(todayISO()), [])

  const value = useMemo(
    () => ({ tab, setTab, today, selectedDate, setSelectedDate, isArchive, backToActiveWeek }),
    [tab, setTab, today, selectedDate, isArchive, backToActiveWeek],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp, AppProvider içinde kullanılmalı')
  return c
}
