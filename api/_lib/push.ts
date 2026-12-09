// Sunucu tarafı ortak yardımcılar (Vercel Functions). "_" ile başlayan klasör rota oluşturmaz.
// web-push v4 saf ESM: default export yok, yalnızca adlandırılmış export'lar var
import * as webpush from 'web-push'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface PushRow {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
}

export interface PushPayload {
  title: string
  body: string
  tag?: string
  url?: string
}

const env = (k: string) => process.env[k]?.trim() || ''

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/** Eksik ortam değişkenlerini adıyla döndürür */
export function missingEnv(): string[] {
  const need: [string, string][] = [
    ['SUPABASE_URL veya VITE_SUPABASE_URL', env('SUPABASE_URL') || env('VITE_SUPABASE_URL')],
    ['SUPABASE_SERVICE_ROLE_KEY', env('SUPABASE_SERVICE_ROLE_KEY')],
    ['VAPID_PUBLIC_KEY veya VITE_VAPID_PUBLIC_KEY', env('VAPID_PUBLIC_KEY') || env('VITE_VAPID_PUBLIC_KEY')],
    ['VAPID_PRIVATE_KEY', env('VAPID_PRIVATE_KEY')],
  ]
  return need.filter(([, v]) => !v).map(([k]) => k)
}

let configured = false
function configure() {
  if (configured) return
  webpush.setVapidDetails(
    env('VAPID_SUBJECT') || 'mailto:admin@example.com',
    env('VAPID_PUBLIC_KEY') || env('VITE_VAPID_PUBLIC_KEY'),
    env('VAPID_PRIVATE_KEY'),
  )
  configured = true
}

/** RLS'i aşan servis istemcisi — YALNIZCA sunucuda */
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL') || env('VITE_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * Abonelik listesine bildirim gönderir. Süresi dolmuş (404/410) abonelikler veritabanından silinir.
 * Dönen değer: başarıyla iletilen cihaz sayısı.
 */
export async function sendToSubscriptions(db: SupabaseClient, subs: PushRow[], payload: PushPayload) {
  configure()
  const body = JSON.stringify(payload)
  const dead: string[] = []
  let sent = 0
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60,
          urgency: 'high',
        })
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) dead.push(s.id)
        else console.error('push hata', code, (e as Error).message)
      }
    }),
  )
  if (dead.length) await db.from('push_subscriptions').delete().in('id', dead)
  return sent
}
