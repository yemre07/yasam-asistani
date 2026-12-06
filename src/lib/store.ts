import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { ALL_TABLES, type TableMap, type TableName } from './types'
import { toast } from './toast'

/**
 * Tek kullanıcılı global veri deposu — cache-first.
 * - Son bilinen veri localStorage'dan senkron okunur; arayüz açılır açılmaz çizilir.
 * - Tablolar ihtiyaç anında (aktif sekme açılınca) paralel çekilir ve sessizce güncellenir.
 * - Supabase Realtime ile diğer cihazlardaki değişiklikler anlık uygulanır.
 * - Yazma işlemleri iyimser (optimistic) olarak yerelde hemen görünür.
 */

type Row<K extends TableName> = TableMap[K]
type State = { [K in TableName]: Row<K>[] }

/**
 * idle:    hiç yüklenmedi
 * stale:   önbellekten geldi, gösterilebilir; arka planda tazelenmeli
 * ready:   bu oturumda sunucudan çekildi
 * missing: Supabase'de tablo yok (şema güncellenmemiş)
 * error:   çekilemedi ve gösterilecek önbellek yok
 */
export type TableStatus = 'idle' | 'stale' | 'ready' | 'missing' | 'error'

const emptyState = (): State => Object.fromEntries(ALL_TABLES.map((t) => [t, []])) as unknown as State
const idleStatus = () => Object.fromEntries(ALL_TABLES.map((t) => [t, 'idle'])) as Record<TableName, TableStatus>

let state: State = emptyState()
let status = idleStatus()
let uid: string | null = null
let channel: RealtimeChannel | null = null
const inflight = new Map<TableName, Promise<void>>()
/** Oturum Supabase tarafından doğrulandı mı? Doğrulanmadan sorgu atılmaz (önbelleği boş yanıtla ezmemek için). */
let confirmed = false
const pending = new Set<TableName>()
const listeners = new Set<() => void>()

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const emit = () => {
  listeners.forEach((l) => l())
  scheduleSave()
}

const NUMERIC_FIELDS = ['weight_kg'] as const

function normalize<T>(row: T): T {
  const r = row as Record<string, unknown>
  for (const f of NUMERIC_FIELDS) if (f in r && r[f] != null) r[f] = Number(r[f])
  return row
}

function setTable<K extends TableName>(t: K, rows: Row<K>[]) {
  state = { ...state, [t]: rows }
  emit()
}

function setStatus(t: TableName, s: TableStatus) {
  if (status[t] === s) return
  status = { ...status, [t]: s }
  emit()
}

function mergeRow<K extends TableName>(t: K, row: Row<K>) {
  const r = normalize(row) as Row<K> & { id: string }
  const list = state[t] as (Row<K> & { id: string })[]
  const i = list.findIndex((x) => x.id === r.id)
  const next = i === -1 ? [...list, r] : list.map((x, j) => (j === i ? { ...x, ...r } : x))
  setTable(t, next as Row<K>[])
}

function dropRow<K extends TableName>(t: K, id: string) {
  const list = state[t] as (Row<K> & { id: string })[]
  if (!list.some((x) => x.id === id)) return
  setTable(t, list.filter((x) => x.id !== id) as Row<K>[])
}

// ───────────────────────── localStorage önbelleği ─────────────────────────

const CACHE_VERSION = 1
const LAST_UID_KEY = 'ya:last-uid'
const cacheKey = (u: string) => `ya:cache:v${CACHE_VERSION}:${u}`
const seededKey = (u: string) => `ya:seeded:${u}`
const MAX_CACHE_CHARS = 4_000_000 // ~4 MB: localStorage kotasının altında kal

interface CacheShape {
  v: number
  uid: string
  savedAt: number
  tables: Partial<Record<TableName, unknown[]>>
  missing?: TableName[]
}

let saveTimer: number | undefined

function scheduleSave() {
  if (!uid) return
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(saveNow, 600)
}

function saveNow() {
  window.clearTimeout(saveTimer)
  if (!uid) return
  const tables: CacheShape['tables'] = {}
  for (const t of ALL_TABLES) if (status[t] === 'ready' || status[t] === 'stale') tables[t] = state[t]
  const missing = ALL_TABLES.filter((t) => status[t] === 'missing')
  try {
    const json = JSON.stringify({ v: CACHE_VERSION, uid, savedAt: Date.now(), tables, missing } satisfies CacheShape)
    if (json.length > MAX_CACHE_CHARS) return
    localStorage.setItem(cacheKey(uid), json)
    localStorage.setItem(LAST_UID_KEY, uid)
  } catch {
    // Kota dolduysa önbelleği bırak; uygulama yine çalışır, sadece ilk açılış ağdan olur
    try {
      localStorage.removeItem(cacheKey(uid))
    } catch {
      /* yok say */
    }
  }
}

function clearCache(u: string | null) {
  try {
    if (u) localStorage.removeItem(cacheKey(u))
    localStorage.removeItem(LAST_UID_KEY)
  } catch {
    /* yok say */
  }
}

/** Modül yüklenirken senkron çalışır: son kullanıcının verisini anında belleğe alır */
function hydrate() {
  try {
    const last = localStorage.getItem(LAST_UID_KEY)
    if (!last) return
    const raw = localStorage.getItem(cacheKey(last))
    if (!raw) return
    const c = JSON.parse(raw) as CacheShape
    if (c.v !== CACHE_VERSION || c.uid !== last) return
    const next = emptyState() as Record<TableName, unknown[]>
    const st = idleStatus()
    for (const t of ALL_TABLES) {
      const rows = c.tables[t]
      if (Array.isArray(rows)) {
        next[t] = rows.map(normalize)
        st[t] = 'stale'
      }
    }
    for (const t of c.missing ?? []) if (st[t] === 'idle') st[t] = 'stale'
    state = next as State
    status = st
    uid = last
  } catch {
    /* bozuk önbellek: yok say */
  }
}
hydrate()

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', saveNow)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow())
}

// ───────────────────────── Sunucudan çekme ─────────────────────────

/** 1000 satır limitini aşmak için sayfalı çekim */
export async function fetchAll<K extends TableName>(t: K): Promise<Row<K>[]> {
  const page = 1000
  let from = 0
  const out: Row<K>[] = []
  for (;;) {
    const { data, error } = await supabase
      .from(t)
      .select('*')
      .order('created_at', { ascending: true })
      .range(from, from + page - 1)
    if (error) throw error
    out.push(...((data ?? []) as Row<K>[]).map(normalize))
    if (!data || data.length < page) break
    from += page
  }
  return out
}

const isMissingTable = (e: unknown) => {
  const err = e as { code?: string; message?: string }
  return err?.code === 'PGRST205' || err?.code === '42P01' || /could not find the table/i.test(err?.message ?? '')
}

let offlineNotified = false

function loadTable(t: TableName): Promise<void> {
  const existing = inflight.get(t)
  if (existing) return existing
  const owner = uid
  const p = fetchAll(t)
    .then((rows) => {
      if (uid !== owner) return
      state = { ...state, [t]: rows }
      status = { ...status, [t]: 'ready' }
      emit()
    })
    .catch((e) => {
      if (uid !== owner) return
      if (isMissingTable(e)) {
        console.warn(`Tablo bulunamadı: ${t}. supabase-schema.sql dosyasını çalıştırın.`)
        state = { ...state, [t]: [] }
        setStatus(t, 'missing')
      } else if (status[t] === 'stale') {
        // Ağ yok: önbellekteki veriyle devam et
        if (!offlineNotified) {
          offlineNotified = true
          toast('Çevrimdışı: son kaydedilen veriler gösteriliyor', 'info')
        }
      } else {
        console.warn(`${t} yüklenemedi:`, e)
        setStatus(t, 'error')
      }
    })
    .finally(() => inflight.delete(t))
  inflight.set(t, p)
  emit()
  return p
}

/**
 * Verilen tabloları PARALEL çeker. Bu oturumda zaten tazelenmiş ('ready') tablolar atlanır;
 * önbellekten gelen ('stale') tablolar ekranda kalırken arka planda sessizce güncellenir.
 */
export function ensureTables(tables: readonly TableName[], opts: { force?: boolean } = {}) {
  if (!uid) return Promise.resolve()
  if (!confirmed) {
    tables.forEach((t) => pending.add(t))
    return Promise.resolve()
  }
  const todo = tables.filter((t) => opts.force || status[t] === 'idle' || status[t] === 'stale' || status[t] === 'error')
  return Promise.all(todo.map(loadTable)).then(() => undefined)
}

/** Pencere tekrar odaklandığında veya elle yenilemede: şimdiye kadar açılmış tabloları tazele */
export function refreshAll() {
  const loaded = ALL_TABLES.filter((t) => status[t] !== 'idle')
  return ensureTables(loaded, { force: true })
}

// ───────────────────────── Oturum yönetimi ─────────────────────────

const SEED_TABLES: TableName[] = ['habits', 'workout_templates', 'template_exercises']

/** Oturum doğrulandığında çağrılır. Farklı kullanıcıysa önbellek temizlenir. */
export function setUser(userId: string) {
  if (uid !== userId) {
    if (uid) clearCache(uid)
    stopRealtime()
    inflight.clear()
    state = emptyState()
    status = idleStatus()
    uid = userId
    emit()
  }
  if (!channel) startRealtime(userId)
  confirmed = true
  if (pending.size) {
    const queued = [...pending]
    pending.clear()
    ensureTables(queued)
  }

  // İlk girişte örnek şablon + alışkanlıklar — arka planda, hiçbir şeyi bekletmeden
  let seeded = false
  try {
    seeded = localStorage.getItem(seededKey(userId)) === '1'
  } catch {
    /* yok say */
  }
  if (!seeded) {
    supabase.rpc('seed_my_data').then(({ error }) => {
      if (error) return console.warn('seed_my_data:', error.message)
      try {
        localStorage.setItem(seededKey(userId), '1')
      } catch {
        /* yok say */
      }
      if (uid !== userId) return
      const loaded = SEED_TABLES.filter((t) => status[t] !== 'idle')
      if (loaded.length) ensureTables(loaded, { force: true })
    })
  }
}

export function startRealtime(userId: string) {
  stopRealtime()
  let ch = supabase.channel(`sync-${userId}`)
  for (const t of ALL_TABLES) {
    ch = ch.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: t, filter: `user_id=eq.${userId}` },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as { id?: string }).id
          if (id) dropRow(t, id)
        } else {
          mergeRow(t, payload.new as Row<typeof t>)
        }
      },
    )
  }
  // DELETE olayları RLS filtresinden geçemeyebilir: filtresiz dinleyici de ekle (sadece id içerir)
  for (const t of ALL_TABLES) {
    ch = ch.on('postgres_changes', { event: 'DELETE', schema: 'public', table: t }, (payload) => {
      const id = (payload.old as { id?: string }).id
      if (id) dropRow(t, id)
    })
  }
  channel = ch.subscribe()
}

export function stopRealtime() {
  if (channel) supabase.removeChannel(channel)
  channel = null
}

/** Çıkışta: bellek + önbellek temizlenir */
export function resetStore() {
  stopRealtime()
  window.clearTimeout(saveTimer)
  clearCache(uid)
  inflight.clear()
  pending.clear()
  confirmed = false
  state = emptyState()
  status = idleStatus()
  uid = null
  listeners.forEach((l) => l())
}

// ───────────────────────── React kancaları ─────────────────────────

export function useTable<K extends TableName>(t: K): Row<K>[] {
  return useSyncExternalStore(subscribe, () => state[t])
}

export function useTableStatus(t: TableName): TableStatus {
  return useSyncExternalStore(subscribe, () => status[t])
}

/** Bir grup tablonun ekrana çizilebilirlik durumu */
export function useTablesState(tables: readonly TableName[]): 'ready' | 'loading' | 'error' {
  return useSyncExternalStore(subscribe, () => {
    let loading = false
    for (const t of tables) {
      const s = status[t]
      if (s === 'error') return 'error'
      if (s === 'idle') loading = true
    }
    return loading ? 'loading' : 'ready'
  })
}

export function useUid() {
  return useSyncExternalStore(subscribe, () => uid)
}

export function getTable<K extends TableName>(t: K): Row<K>[] {
  return state[t]
}

function fail(e: unknown): never {
  const msg = (e as { message?: string })?.message ?? 'Bilinmeyen hata'
  toast(`Kaydedilemedi: ${msg}`, 'error')
  throw e
}

type Insert<K extends TableName> = Partial<Row<K>>

export const db = {
  async insert<K extends TableName>(t: K, values: Insert<K>): Promise<Row<K>> {
    const { data, error } = await supabase
      .from(t)
      .insert({ ...values, user_id: uid } as never)
      .select()
      .single()
    if (error) fail(error)
    mergeRow(t, data as Row<K>)
    return data as Row<K>
  },

  async insertMany<K extends TableName>(t: K, values: Insert<K>[]): Promise<Row<K>[]> {
    if (!values.length) return []
    const { data, error } = await supabase
      .from(t)
      .insert(values.map((v) => ({ ...v, user_id: uid })) as never)
      .select()
    if (error) fail(error)
    for (const r of (data ?? []) as Row<K>[]) mergeRow(t, r)
    return data as Row<K>[]
  },

  async upsert<K extends TableName>(t: K, values: Insert<K>, onConflict: string): Promise<Row<K>> {
    const { data, error } = await supabase
      .from(t)
      .upsert({ ...values, user_id: uid } as never, { onConflict })
      .select()
      .single()
    if (error) fail(error)
    mergeRow(t, data as Row<K>)
    return data as Row<K>
  },

  /** Kayıt yoksa ekler; varsa (ör. başka cihaz aynı anda eklediyse) mevcut kaydı döndürür, üzerine yazmaz */
  async insertIfAbsent<K extends TableName>(t: K, values: Insert<K>, onConflict: string, match: Record<string, string>): Promise<Row<K>> {
    const { data, error } = await supabase
      .from(t)
      .upsert({ ...values, user_id: uid } as never, { onConflict, ignoreDuplicates: true })
      .select()
    if (error) fail(error)
    let row = (data as Row<K>[] | null)?.[0]
    if (!row) {
      const res = await supabase.from(t).select('*').match(match).single()
      if (res.error) fail(res.error)
      row = res.data as Row<K>
    }
    mergeRow(t, row)
    return row
  },

  async update<K extends TableName>(t: K, id: string, patch: Insert<K>): Promise<void> {
    const prev = (state[t] as (Row<K> & { id: string })[]).find((x) => x.id === id)
    if (prev) mergeRow(t, { ...prev, ...patch })
    const { error } = await supabase.from(t).update(patch as never).eq('id', id)
    if (error) {
      if (prev) mergeRow(t, prev)
      fail(error)
    }
  },

  async remove<K extends TableName>(t: K, id: string): Promise<void> {
    const prev = (state[t] as (Row<K> & { id: string })[]).find((x) => x.id === id)
    dropRow(t, id)
    const { error } = await supabase.from(t).delete().eq('id', id)
    if (error) {
      if (prev) mergeRow(t, prev)
      fail(error)
    }
  },
}

/** Cascade silinen alt kayıtları yerelde de temizlemek için */
export function dropWhere<K extends TableName>(t: K, pred: (r: Row<K>) => boolean) {
  const list = state[t]
  const next = list.filter((r) => !pred(r))
  if (next.length !== list.length) setTable(t, next)
}

export const getUid = () => uid
