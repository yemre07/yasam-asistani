# Proje Anayasası: Kişisel Yaşam, Antrenman, Beslenme ve Genel Kültür PWA

## Genel Vizyon ve Tasarım Dili
- **Arayüz Hissiyatı:** Apple / Linear tarzı minimal, sade, premium koyu gri tonları. Kalabalık ve göz yoran öğeler yasak.
- **Renk Paleti:**
  - Ana Arka Plan: `#111113` (Derin Antrasit)
  - Kart Yüzeyleri: `#18181B` (Koyu Gri) ve ikincil yüzeyler `#222226`
  - İnce Kenarlıklar (Borders): `#2E2E34`
  - Ana Metin: `#F4F4F5` (Kırık Beyaz), İkincil Metin: `#A1A1AA` (Gümüş Gri)
  - Vurgu Rengi (Accent): `#E4E4E7` (Platin) ve onay/başarı durumları için `#34D399`
- **Dil:** Uygulamadaki tüm arayüz metinleri, butonlar, gün isimleri ve placeholder'lar %100 Türkçe olacak.
- **Mobil Öncelikli (PWA):** Alt kısımda sabit 5 sekmeli navigasyon barı (Bugün, Rutin, Antrenman, Beslenme, Kültür); alt menü en fazla 5 öğe olur, ikincil sayfalar (Ayarlar, Arşiv) üst header ikonlarındadır yer alacak. `vite-plugin-pwa` ile ana ekrana kurulabilir tam ekran PWA olacak.

## Teknoloji Yığını ve Bulut Mimarisi
- **Core:** React 18+, TypeScript, Vite
- **Stil:** Tailwind CSS
- **Backend & Veritabanı:** `@supabase/supabase-js` (Supabase PostgreSQL + Supabase Storage + Supabase Auth e-posta/şifre girişi). Tüm veriler cihazlar arası (PC + Mobil) anlık senkronize olacak.
- **İkonlar:** `lucide-react`
- **Görsel Optimizasyonu:** Öğün fotoğrafları Supabase Storage'a (`meal-photos` bucket) yüklenmeden önce istemci tarafında HTML5 Canvas ile sıkıştırılacak (max genişlik 800px, JPEG kalite 0.75).

## Modül Kuralları ve İş Mantığı

### 1. Haftalık Odaklı Zaman Yönetimi (Çok Kritik)
- Ana ekranlarda **asla** devasa aylık takvimler veya aylar öncesinin kalabalığı gösterilmeyecek.
- Üst kısımda yalnızca **aktif haftanın 7 günü (Pzt - Paz)** şerit halinde yer alacak. Yeni hafta başladığında (Pazartesi) ekran temiz sıfırdan açılacak.
- Sağ üst köşede sade bir **"Arşiv / Geçmiş"** butonu bulunacak. Kullanıcı geçmiş haftalara veya 3 ay önceki herhangi bir güne buradan ulaşıp okuyabilecek; tek tıkla **"Aktif Haftaya Dön"** diyebilecek.

### 2. Ana Ekran ("Bugün" Sekmesi)
- **Motivasyon Sözü:** Her gün değişen sade Türkçe motivasyon cümlesi kartı.
- **Sabah Olumlaması & Günün Şükrü:** Kullanıcının her gün kendine yazdığı olumlama ve şükür kutuları (tarih bazlı kaydedilir, arşivden okunabilir).
- **Anlık Hızlı Not Kutusu (Scratchpad):** Gün içinde akla gelen fikirleri/yapılacakları tek satırda yazıp listeye ekleme ve tamamlanınca silme/tikleme alanı.
- **Pazar Değerlendirmesi (Weekly Review):** Pazar günleri (veya istendiğinde açılan mini özet kartında) o haftanın otomatik karnesi: tamamlanan antrenman sayısı, haftalık alışkanlık başarı oranı, temiz öğün sayısı ve haftalık kilo değişimi.

### 3. Rutin & Esnek Streak Sistemi ("Rutin" Sekmesi)
- Sınırsız alışkanlık/sayaç ekleme ve düzenleme.
- **İki Farklı Takip Tipi:**
  1. **Kesintisiz Gün Sayacı (Streak):** "X gündür yapmıyorum / aksatmıyorum" şeklinde net gün sayacı.
  2. **Haftalık Hedefli Alışkanlık:** Örneğin "Haftada 4 gün İngilizce çalış". Aktif haftanın 7 günü içinde kaç gün tiklendiğini `3/4` şeklinde gösterir.

### 4. Antrenman & Kilo Takibi ("Antrenman" Sekmesi)
- **Upper / Lower Şablonları:** Kullanıcı kendi program günlerini (Upper A, Lower A, Upper B, Lower B) ve içindeki hareketleri tek tek oluşturup düzenleyebilecek.
- **Tarih Endeksli Boşluksuz Yan Yana Tablo (Progression Matrix):**
  - Takvimdeki boş günler gösterilmeyecek.
  - Yalnızca antrenmana gidilen günler tarih başlığıyla (ör. `06 Ara`, `09 Ara`) **yan yana sütunlar** halinde dizilecek; arada dinlenme günleri olsa bile iki antrenman bitişik görünecek.
  - Hücrelerde ağırlık ve tekrar sayıları (ör. `80kg x 8, 8, 7`) yer alacak; bir önceki antrenman verisinin yanında küçük hedef hatırlatması ve hareket bazlı kısa form notu bulunacak.
- **Vücut Ağırlığı (Kilo) Takibi:** Sekmenin üst kısmında hızlı kilo girişi ve haftalık kilo trendini gösteren minimal bir çizgi grafik.

### 5. Görsel Beslenme Günlüğü ("Beslenme" Sekmesi)
- Seçili güne ait öğün fotoğrafı yükleme (Supabase Storage), öğün adı ve not alanı.
- **Hızlı Öğün Etiketleri:** Fotoğrafın yanında tek tıkla seçilebilen etiketler (`Yüksek Protein`, `Temiz Öğün`, `Kaçamak`) ve günlük temiz öğün özeti.

### 6. Genel Kültür ("Kültür" Sekmesi)
- **Kazı-Kazan Kartı:** Günlük sürpriz konu HTML5 Canvas kazı-kazan yüzeyiyle gizlenir; yüzeyin %45'i kazınınca tamamı açılır. Kazınma durumu `daily_culture_logs` tablosunda saklanır, yenilemede tekrar kapanmaz.
- **Kart İçeriği:** Konu başlığı, kategori, 2-3 cümlelik merak uyandırıcı özet ve 15-30 dakikalık araştırma için 3 rehber soru/anahtar kelime.
- **Konu Havuzu:** Harici API yok; `src/data/generalKnowledgeTopics.ts` içinde 6 kategoride en az 120 Türkçe konu. Kategoriler gün gün döner, daha önce gösterilmiş konu tekrar gelmez. Konu `id`'leri veritabanında saklandığı için değiştirilmez; yeni konular sona eklenir.
- **Takip:** "Bugün Ne Öğrendim?" notu, "Öğrenildi Olarak İşaretle" butonu, toplam öğrenilen konu sayısı, kategori dağılımı ve aranabilir/filtrelenebilir öğrenme arşivi.

### 7. Ayarlar
- **Veri Güvenliği:** Ayarlar modalında tüm veritabanını JSON olarak yedekleme (Export) butonu bulunsun.

> Not: Bütçe modülü kullanıcı kararıyla tamamen kaldırılmıştır; yeniden eklenmeyecek.
