import { supabase } from './supabase'

/**
 * Web Push istemci tarafı:
 * - Bildirim izni ister, Service Worker üzerinden PushManager aboneliği oluşturur
 * - Aboneliği Supabase `push_subscriptions` tablosuna kaydeder (cihaz başına bir satır)
 * - Sunucu (Vercel /api/*) bu aboneliklere VAPID ile imzalı push gönderir
 */

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

export type PushState = 'unsupported' | 'ios-install' | 'no-key' | 'denied' | 'off' | 'on'

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function registration() {
  // Service Worker yalnızca production build'de kayıtlıdır (vite-plugin-pwa)
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((r) => setTimeout(() => r(null), 4000)),
  ])
  if (!reg) throw new Error('Service Worker hazır değil. Uygulamanın yayınlanmış (build) sürümünü kullan.')
  return reg
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'ios-install' : 'unsupported'
  if (!VAPID_PUBLIC_KEY) return 'no-key'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  try {
    const reg = await registration()
    return (await reg.pushManager.getSubscription()) ? 'on' : 'off'
  } catch {
    return 'off'
  }
}

async function saveSubscription(sub: PushSubscription) {
  const json = sub.toJSON()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh ?? '',
      auth: json.keys?.auth ?? '',
      user_agent: navigator.userAgent.slice(0, 250),
    },
    { onConflict: 'endpoint' },
  )
  if (error) throw error
}

/** İzin ister, abone olur ve aboneliği buluta kaydeder */
export async function enablePush() {
  if (!pushSupported()) throw new Error('Bu tarayıcı bildirimleri desteklemiyor')
  if (!VAPID_PUBLIC_KEY) throw new Error('VITE_VAPID_PUBLIC_KEY tanımlı değil')
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Bildirim izni verilmedi')
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  // Anahtar değiştiyse eski aboneliği yenile
  const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
  const current = sub?.options.applicationServerKey
  if (sub && current && !sameKey(new Uint8Array(current), key)) {
    await sub.unsubscribe()
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await saveSubscription(sub)
}

const sameKey = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i])

/** Bu cihazda bildirimleri kapatır */
export async function disablePush() {
  const reg = await registration()
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}

/** İzin verilmişse aboneliğin bulutta kayıtlı olduğundan emin ol (açılışta sessizce) */
export async function syncPushSubscription() {
  try {
    if (!pushSupported() || !VAPID_PUBLIC_KEY || Notification.permission !== 'granted') return
    const reg = await registration()
    const sub = await reg.pushManager.getSubscription()
    if (sub) await saveSubscription(sub)
  } catch {
    /* sessiz */
  }
}

/** Kullanıcının tüm cihazlarına test bildirimi gönderir */
export async function sendTestPush(): Promise<number> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Oturum bulunamadı')
  const res = await fetch('/api/test-push', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  const body = (await res.json().catch(() => ({}))) as { sent?: number; error?: string }
  if (!res.ok) throw new Error(body.error ?? `Sunucu hatası (${res.status})`)
  return body.sent ?? 0
}
