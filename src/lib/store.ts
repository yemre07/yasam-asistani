import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { ALL_TABLES, type TableMap, type TableName } from './types'
import { toast } from './toast'

/**
 * Basit, tek kullanıcılı global veri deposu.
 * - Giriş sonrası tüm tablolar sayfalı olarak bir kez çekilir (kişisel veri hacmi küçüktür).
 * - Supabase Realtime ile diğer cihazlardaki değişiklikler anlık uygulanır.
 * - Yazma işlemleri iyimser (optimistic) olarak yerelde hemen görünür.
 */

type Row<K extends TableName> = TableMap[K]
type State = { [K in TableName]: Row<K>[] }

const emptyState = (): State =>
  Object.fromEntries(ALL_TABLES.map((t) => [t, []])) as unknown as State

let state: State = emptyState()
let loaded = false
let uid: string | null = null
let channel: RealtimeChannel | null = null
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const NUMERIC_FIELDS = ['weight_kg'] as const

function normalize<T>(row: T): T {
  const r = row as Record<string, unknown>
  for (const f of NUMERIC_FIELDS) if (f in r && r[f] != null) r[f] = Number(r[f])
  // "date" kolonu timestamp tipindeyse ('2026-12-07T00:00:00+00:00') → 'YYYY-MM-DD'
  if (typeof r.date === 'string' && r.date.length > 10) r.date = r.date.slice(0, 10)
  return row
}

function setTable<K extends TableName>(t: K, rows: Row<K>[]) {
  state = { ...state, [t]: rows }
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

/** Supabase'de henüz oluşturulmamış tablolar (ör. şema güncellenmeden yeni modül) */
let missing = new Set<TableName>()
const isMissingTable = (e: unknown) => {
  const err = e as { code?: string; message?: string }
  return err?.code === 'PGRST205' || err?.code === '42P01' || /could not find the table/i.test(err?.message ?? '')
}

export async function loadAll(userId: string) {
  uid = userId
  const results = await Promise.allSettled(ALL_TABLES.map((t) => fetchAll(t)))
  const next = emptyState() as Record<TableName, unknown[]>
  const nextMissing = new Set<TableName>()
  ALL_TABLES.forEach((t, i) => {
    const r = results[i]
    if (r.status === 'fulfilled') next[t] = r.value
    else if (isMissingTable(r.reason)) {
      nextMissing.add(t)
      console.warn(`Tablo bulunamadı: ${t}. supabase-schema.sql dosyasını çalıştırın.`)
    } else throw r.reason
  })
  missing = nextMissing
  state = next as State
  loaded = true
  emit()
}

export function useTableMissing(t: TableName) {
  return useSyncExternalStore(subscribe, () => missing.has(t))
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

export function resetStore() {
  stopRealtime()
  state = emptyState()
  loaded = false
  uid = null
  emit()
}

/** Pencere tekrar odaklandığında (ör. telefon uykudan çıkınca) veriyi tazele */
export async function refreshAll() {
  if (!uid) return
  try {
    await loadAll(uid)
  } catch {
    /* sessiz */
  }
}

export function useTable<K extends TableName>(t: K): Row<K>[] {
  return useSyncExternalStore(subscribe, () => state[t])
}

export function useLoaded() {
  return useSyncExternalStore(subscribe, () => loaded)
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

  /**
   * Kayıt yoksa ekler; varsa mevcut kaydı döndürür ve ÜZERİNE YAZMAZ.
   * `.upsert(..., { onConflict, ignoreDuplicates: true })` = INSERT ... ON CONFLICT DO NOTHING.
   * Çift istek (React Strict Mode, iki cihaz) veya eşzamanlı ekleme durumunda hata vermez.
   */
  async insertIfAbsent<K extends TableName>(t: K, values: Insert<K>, onConflict: string, match: Record<string, string>): Promise<Row<K>> {
    const { data, error } = await supabase
      .from(t)
      .upsert({ ...values, user_id: uid } as never, { onConflict, ignoreDuplicates: true })
      .select()
    // 23505: başka bir tekil kısıt çakıştı → mevcut kaydı okumayı dene, olmazsa hatayı ilet
    if (error && error.code !== '23505') fail(error)
    let row = (data as Row<K>[] | null)?.[0]
    if (!row) {
      const res = await supabase.from(t).select('*').match(match).limit(1).maybeSingle()
      if (res.error) fail(res.error)
      if (!res.data) {
        if (error) fail(error)
        throw new Error('Kayıt oluşturulamadı')
      }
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
