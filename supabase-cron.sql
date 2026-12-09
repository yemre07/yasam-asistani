-- =====================================================================
-- Hatırlatıcı zamanlayıcısı: Supabase pg_cron her dakika Vercel'deki
-- /api/reminders-cron uç noktasını çağırır; o da vakti gelen hatırlatıcılar
-- için Web Push gönderir. (Vercel Hobby planındaki Cron Jobs günde yalnızca
-- 1 kez çalışabildiği için dakikalık tetikleme Supabase'den yapılır.)
--
-- ÇALIŞTIRMADAN ÖNCE aşağıdaki iki değeri değiştirin:
--   https://SENIN-PROJEN.vercel.app  → Vercel'deki uygulama adresin
--   CRON_SECRET_DEGERI               → Vercel'e eklediğin CRON_SECRET ile AYNI değer
-- Tekrar çalıştırmak güvenlidir (eski görev silinip yeniden oluşturulur).
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  perform cron.unschedule('yasam-reminders');
exception when others then null;
end $$;

select cron.schedule(
  'yasam-reminders',
  '* * * * *',  -- her dakika (5 dakikada bir için: '*/5 * * * *')
  $$
  select net.http_get(
    url     := 'https://SENIN-PROJEN.vercel.app/api/reminders-cron',
    headers := jsonb_build_object('Authorization', 'Bearer CRON_SECRET_DEGERI'),
    timeout_milliseconds := 25000
  );
  $$
);

-- Kontrol:  select * from cron.job;
-- Son çalışmalar:  select * from cron.job_run_details order by start_time desc limit 10;
-- HTTP yanıtları:  select id, status_code, content from net._http_response order by created desc limit 10;
-- Durdurmak için:  select cron.unschedule('yasam-reminders');
