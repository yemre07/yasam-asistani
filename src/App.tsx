import { lazy, Suspense, useEffect } from 'react'
import { DatabaseZap } from 'lucide-react'
import { useAuth } from './hooks/useAuth'
import { ensureTables, refreshAll, resetStore, setUser, useTablesState, useUid } from './lib/store'
import { TAB_TABLES } from './lib/dataDeps'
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
import { Button, Card } from './components/ui'
import { greeting } from './lib/delight'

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
  const authUid = session?.user.id
  const storeUid = useUid() // önbellekten senkron gelir → ilk karede belli

  // Oturum doğrulanınca: aynı kullanıcıysa önbellek korunur, farklıysa temizlenir
  useEffect(() => {
    if (!ready) return
    if (authUid) setUser(authUid)
    else if (storeUid) resetStore()
  }, [ready, authUid]) // eslint-disable-line react-hooks/exhaustive-deps

  // Uygulama arka plandan dönünce açılmış tabloları sessizce tazele
  useEffect(() => {
    if (!authUid) return
    let last = Date.now()
    const onVis = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 30_000) {
        last = Date.now()
        refreshAll()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [authUid])

  // Cache-first: oturum kontrolü sürerken bile son bilinen kullanıcının verisiyle hemen çiz
  if (!ready) return storeUid ? <Main /> : <Splash />
  if (!session) return <AuthScreen />
  if (storeUid !== authUid) return null // kullanıcı değişimi: tek karelik geçiş
  return <Main />
}

function Main() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}

function Shell() {
  const { tab, selectedDate, today } = useApp()
  const uid = useUid()
  const title = tab === 'today' && selectedDate === today ? greeting() : TITLES[tab]
  const tables = TAB_TABLES[tab]
  const dataState = useTablesState(tables)

  // Sadece aktif sekmenin tablolarını (paralel) çek; diğerleri sekmeye geçilince yüklenir
  useEffect(() => {
    ensureTables(tables)
  }, [tab, uid]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <main className="pt-safe mx-auto max-w-xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <TopBar title={title} />
        {dataState === 'ready' ? (
          <Suspense fallback={<TabSkeleton />}>
            <div key={tab} className="anim-tab">
              {tab === 'today' && <TodayTab />}
              {tab === 'routine' && <RoutineTab />}
              {tab === 'workout' && <WorkoutTab />}
              {tab === 'nutrition' && <NutritionTab />}
              {tab === 'culture' && <CultureTab />}
            </div>
          </Suspense>
        ) : dataState === 'loading' ? (
          <TabSkeleton />
        ) : (
          <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <DatabaseZap className="size-7 text-ink-3" />
            <div>
              <p className="font-medium">Veriler yüklenemedi</p>
              <p className="mt-1 text-xs text-ink-3">İnternet bağlantını kontrol et. Sorun sürerse supabase-schema.sql dosyasının çalıştırıldığından emin ol.</p>
            </div>
            <Button size="sm" onClick={() => ensureTables(tables, { force: true })}>
              Tekrar dene
            </Button>
          </Card>
        )}
      </main>
      <BottomNav />
      <Toasts />
    </>
  )
}

/** Sadece hiç önbellek yokken, sekme verisi ilk kez gelirken görünür */
function TabSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Yükleniyor">
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="h-[60px] animate-pulse rounded-xl border border-line bg-card" />
        ))}
      </div>
      {[120, 92, 160].map((h, i) => (
        <div key={i} className="animate-pulse rounded-2xl border border-line bg-card" style={{ height: h, animationDelay: `${i * 120}ms` }} />
      ))}
    </div>
  )
}
