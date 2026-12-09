# Yaşam Asistanı (PWA)

Rutin, antrenman, beslenme takibi ve günlük genel kültür kartları. React + TypeScript + Vite + Tailwind + Supabase.

## Kurulum

1. **Veritabanı:** Supabase Dashboard → **SQL Editor** → `supabase-schema.sql` içeriğini yapıştır → **Run**.
   Tabloları, RLS politikalarını, `meal-photos` bucket'ını, ilk açılış verisi trigger'ını ve Realtime ayarlarını oluşturur. Tekrar çalıştırmak güvenlidir.
2. **Auth ayarı:** Authentication → Providers → Email açık olmalı.
   - Onay e-postasıyla uğraşmak istemiyorsan "Confirm email" seçeneğini kapat.
   - Authentication → URL Configuration → Site URL'e uygulamanın adresini yaz (ör. `http://localhost:5173` veya yayın adresin).
3. **Çalıştır:**
   ```bash
   npm install
   npm run dev
   ```
4. Kendi hesabını oluşturduktan sonra (tek kullanıcılı kullanım için) Authentication → Sign In / Providers → **Allow new users to sign up** seçeneğini kapat.

`.env` dosyası şu değişkenleri içermeli:
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

## Vercel'e deploy
1. [vercel.com/new](https://vercel.com/new) → GitHub reposunu (**yasam-asistani**) içe aktar. Framework otomatik **Vite** algılanır (`vercel.json` hazır).
2. **Environment Variables** bölümüne ekle (Production + Preview):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Deploy**. Sonra her `git push` otomatik yeni sürüm yayınlar.
4. Supabase → Authentication → URL Configuration:
   - **Site URL:** `https://<proje-adın>.vercel.app`
   - **Redirect URLs:** `https://<proje-adın>.vercel.app/**` ve `http://localhost:5173/**`

Telefonda adresi açıp **Ana Ekrana Ekle** dediğinde tam ekran PWA olarak çalışır.

## Saatli hatırlatıcılar (Web Push)
Üst menüdeki **zil** ikonu → hatırlatıcı ekle (başlık, saat, her gün / seçili günler, aktif/pasif).
Akış: Supabase `pg_cron` her dakika → Vercel `/api/reminders-cron` → vakti gelen hatırlatıcılar için Web Push → telefondaki Service Worker bildirimi gösterir (uygulama kapalıyken de).

1. **SQL:** Supabase SQL Editor'de `supabase-reminders.sql` çalıştır (veya güncel `supabase-schema.sql`'in tamamını).
2. **VAPID anahtarları:** proje klasöründe `npx web-push generate-vapid-keys` → Public Key ve Private Key çıktısını not al.
3. **Vercel → Settings → Environment Variables** (Production + Preview):
   | Değişken | Değer |
   |---|---|
   | `VITE_VAPID_PUBLIC_KEY` | Public Key |
   | `VAPID_PRIVATE_KEY` | Private Key (gizli) |
   | `VAPID_SUBJECT` | `mailto:senin@e-postan.com` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → `service_role` (gizli) |
   | `CRON_SECRET` | uzun rastgele bir metin |
   Ardından **Redeploy** (VITE_ değişkenleri build sırasında gömülür).
4. **Zamanlayıcı:** `supabase-cron.sql` içindeki adres ve `CRON_SECRET` değerini değiştirip SQL Editor'de çalıştır.
5. Uygulamada zil → **Bildirimleri Aç** → **Test Bildirimi Gönder**.
   iPhone'da bildirim yalnızca Safari → Paylaş → **Ana Ekrana Ekle** ile kurulan uygulamada çalışır (iOS 16.4+).

## Mimari
- `src/lib/store.ts`: tüm tablolar girişte bir kez çekilir, Supabase Realtime ile cihazlar arası anlık senkron, iyimser (optimistic) yazma.
- `src/context/AppContext.tsx`: aktif sekme, seçili tarih, arşiv modu. Gün/hafta değişimi otomatik algılanır.
- `src/features/*`: Bugün, Rutin, Antrenman, Beslenme, Kültür sekmeleri.
- `src/data/generalKnowledgeTopics.ts`: 126 konuluk Genel Kültür havuzu (id’leri değiştirmeyin, yeni konuları sona ekleyin).
- Fotoğraflar istemcide 800px / JPEG 0.75'e sıkıştırılıp `meal-photos/{user_id}/` altına yüklenir; imzalı URL ile gösterilir.
- Ayarlar → **Tüm Veriyi JSON Olarak Yedekle**.

`scripts/gen-icons.mjs` PWA ikonlarını yeniden üretir.
