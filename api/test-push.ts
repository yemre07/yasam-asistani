// POST /api/test-push — giriş yapmış kullanıcının tüm cihazlarına test bildirimi gönderir.
// İstek başlığı: Authorization: Bearer <Supabase access_token>
import { adminClient, json, missingEnv, sendToSubscriptions, type PushRow } from './_lib/push.js'

export async function POST(request: Request) {
  const missing = missingEnv()
  if (missing.length) return json({ error: `Sunucu ayarı eksik: ${missing.join(', ')}` }, 500)

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Oturum gerekli' }, 401)

  const db = adminClient()
  const { data: userData, error: authErr } = await db.auth.getUser(token)
  if (authErr || !userData.user) return json({ error: 'Oturum geçersiz' }, 401)

  const { data: subs, error } = await db
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')
    .eq('user_id', userData.user.id)
  if (error) return json({ error: error.message }, 500)
  if (!subs?.length) return json({ error: 'Kayıtlı cihaz yok. Önce “Bildirimleri Aç”a dokun.' }, 404)

  const sent = await sendToSubscriptions(db, subs as PushRow[], {
    title: 'Test bildirimi',
    body: 'Bildirimler çalışıyor. Hatırlatıcıların belirlediğin saatte gelecek.',
    tag: 'test',
    url: '/',
  })
  if (!sent) return json({ error: 'Bildirim iletilemedi. “Bildirimleri Aç” ile cihazı yeniden kaydet.' }, 502)
  return json({ sent })
}
