// GET /api/reminders-cron — vakti gelen hatırlatıcılar için Web Push gönderir.
// Supabase pg_cron her dakika çağırır (bkz. supabase-cron.sql). Vercel Cron da kullanılabilir:
// iki durumda da istek "Authorization: Bearer <CRON_SECRET>" başlığı taşımalıdır.
import { adminClient, json, missingEnv, sendToSubscriptions, type PushRow } from './_lib/push.js'

/** Cron gecikirse / 5 dakikada bir çalışırsa da kaçırmamak için tolerans (dakika) */
const WINDOW_MIN = 15

interface ReminderRow {
  id: string
  user_id: string
  title: string
  remind_at: string
  days: number[]
  timezone: string
  last_sent_on: string | null
}

const WEEKDAY: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }

/** Verilen saat diliminde yerel tarih, dakika ve haftanın günü (Pzt = 0) */
function localNow(tz: string, now: Date) {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    }).formatToParts(now)
  } catch {
    return localNow('Europe/Istanbul', now)
  }
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
    weekday: WEEKDAY[p.weekday] ?? 0,
  }
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

async function handle(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return json({ error: 'CRON_SECRET tanımlı değil' }, 500)
  if (request.headers.get('authorization') !== `Bearer ${secret}`) return json({ error: 'Yetkisiz' }, 401)
  const missing = missingEnv()
  if (missing.length) return json({ error: `Sunucu ayarı eksik: ${missing.join(', ')}` }, 500)

  const db = adminClient()
  const { data, error } = await db
    .from('reminders')
    .select('id, user_id, title, remind_at, days, timezone, last_sent_on')
    .eq('enabled', true)
  if (error) return json({ error: error.message }, 500)

  const now = new Date()
  const due: (ReminderRow & { localDate: string })[] = []
  for (const r of (data ?? []) as ReminderRow[]) {
    const t = localNow(r.timezone || 'Europe/Istanbul', now)
    const diff = t.minutes - toMinutes(r.remind_at)
    if (diff < 0 || diff >= WINDOW_MIN) continue
    if (r.days?.length && !r.days.includes(t.weekday)) continue
    if (r.last_sent_on === t.date) continue
    due.push({ ...r, localDate: t.date })
  }
  if (!due.length) return json({ checked: data?.length ?? 0, due: 0, sent: 0 })

  // Önce "bugün gönderildi" olarak işaretle (koşullu güncelleme): üst üste binen cron çalışmaları çift bildirim göndermez
  const claimed: typeof due = []
  for (const r of due) {
    const { data: upd } = await db
      .from('reminders')
      .update({ last_sent_on: r.localDate })
      .eq('id', r.id)
      .or(`last_sent_on.is.null,last_sent_on.neq.${r.localDate}`)
      .select('id')
    if (upd?.length) claimed.push(r)
  }

  const userIds = [...new Set(claimed.map((r) => r.user_id))]
  const { data: subs } = userIds.length
    ? await db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth').in('user_id', userIds)
    : { data: [] as PushRow[] }

  let sent = 0
  for (const r of claimed) {
    const mine = ((subs ?? []) as PushRow[]).filter((s) => s.user_id === r.user_id)
    if (!mine.length) continue
    sent += await sendToSubscriptions(db, mine, {
      title: r.title,
      body: `${r.remind_at} · Hatırlatıcı`,
      tag: `reminder-${r.id}`,
      url: '/',
    })
  }
  return json({ checked: data?.length ?? 0, due: claimed.length, sent })
}

export const GET = handle
export const POST = handle
