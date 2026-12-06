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

## Mimari
- `src/lib/store.ts`: tüm tablolar girişte bir kez çekilir, Supabase Realtime ile cihazlar arası anlık senkron, iyimser (optimistic) yazma.
- `src/context/AppContext.tsx`: aktif sekme, seçili tarih, arşiv modu. Gün/hafta değişimi otomatik algılanır.
- `src/features/*`: Bugün, Rutin, Antrenman, Beslenme, Kültür sekmeleri.
- `src/data/generalKnowledgeTopics.ts`: 126 konuluk Genel Kültür havuzu (id’leri değiştirmeyin, yeni konuları sona ekleyin).
- Fotoğraflar istemcide 800px / JPEG 0.75'e sıkıştırılıp `meal-photos/{user_id}/` altına yüklenir; imzalı URL ile gösterilir.
- Ayarlar → **Tüm Veriyi JSON Olarak Yedekle**.

`scripts/gen-icons.mjs` PWA ikonlarını yeniden üretir.
