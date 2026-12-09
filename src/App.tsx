import { lazy, Suspense, useEffect, useState } from 'react'
import { DatabaseZap } from 'lucide-react'
import { useAuth } from './hooks/useAuth'
import { supabase } from './lib/supabase'
import { loadAll, refreshAll, resetStore, startRealtime, stopRealtime, useLoaded } from './lib/store'
import { AppProvider, useApp, type Tab } from './context/AppContext'
import { AuthScreen } from './features/auth/AuthScreen'
import { TodayTab } from './features/today/TodayTab'
const RoutineTab = lazy(() => import('./features/routine/RoutineTab').then((m) => ({ default: m.RoutineTab })))
const WorkoutTab = lazy(() => import('./features/workout/WorkoutTab').then((m) => ({ default: m.WorkoutTab })))
const NutritionTab = lazy(() => import('./features/nutrition/NutritionTab').then((m) => ({ default: m.NutritionTab })))
const CultureTab = lazy(() => import('./features/culture/CultureTab').then((m) => ({ default: m.CultureTab })))
import { TopBar } from './components/TopBar'
import { BottomNav } from './components/BottomNav'
import { Toasts } from './components/Toasts'
import { Button } from './components/ui'
import { greeting } from './lib/delight'
import { syncPushSubscription } from './lib/push'

const TITLES: Record<Tab, string> = {
  today: 'Bugün',
  routine: 'Rutin',
  workout: 'Antrenman',
  nutrition: 'Beslenme',
  culture: 'Genel Kültür',
}

function Splash({ text = 'Yükleniyor…' }: { text?: string }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 text-sm text-ink-2">
      <img src="/icon.svg" alt="" className="anim-breathe size-14 rounded-2xl" />
      {text}
    </div>
  )
}

export default function App() {
  const { session, ready } = useAuth()
  const uid = session?.user.id
  const loaded = useLoaded()
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!uid) {
      resetStore()
      return
    }
    let cancelled = false
    setError(null)
    ;(async () => {
      try {
        // İlk girişte örnek şablon + alışkanlıkları oluştur (idempotent)
        const { error: seedErr } = await supabase.rpc('seed_my_data')
        if (seedErr) console.warn('seed_my_data:', seedErr.message)
        await loadAll(uid)
        if (!cancelled) {
          startRealtime(uid)
          syncPushSubscription()
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message)
      }
    })()
    return () => {
      cancelled = true
      stopRealtime()
    }
  }, [uid, attempt])

  // Uygulama arka plandan dönünce veriyi tazele (realtime kopmuş olabilir)
  useEffect(() => {
    if (!uid) return
    let last = Date.now()
    const onVis = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 30_000) {
        last = Date.now()
        refreshAll()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [uid])

  if (!ready) return <Splash />
  if (!session) return <AuthScreen />
  if (error)
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <DatabaseZap className="size-8 text-ink-3" />
        <div>
          <p className="font-medium">Veritabanına bağlanılamadı</p>
          <p className="mt-1 text-sm text-ink-2">{error}</p>
          <p className="mt-3 text-xs text-ink-3">
            <code>supabase-schema.sql</code> dosyasını Supabase SQL Editor'da çalıştırdığından emin ol.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setAttempt((a) => a + 1)}>Tekrar dene</Button>
          <Button variant="ghost" onClick={() => supabase.auth.signOut()}>
            Çıkış yap
          </Button>
        </div>
      </div>
    )
  if (!loaded) return <Splash text="Verilerin senkronize ediliyor…" />

  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}

function Shell() {
  const { tab, selectedDate, today } = useApp()
  const title = tab === 'today' && selectedDate === today ? greeting() : TITLES[tab]
  return (
    <>
      <main className="pt-safe mx-auto max-w-xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <TopBar title={title} />
        <Suspense fallback={null}>
        <div key={tab} className="anim-tab">
          {tab === 'today' && <TodayTab />}
          {tab === 'routine' && <RoutineTab />}
          {tab === 'workout' && <WorkoutTab />}
          {tab === 'nutrition' && <NutritionTab />}
          {tab === 'culture' && <CultureTab />}
        </div>
        </Suspense>
      </main>
      <BottomNav />
      <Toasts />
    </>
  )
}
