import { useCallback, useEffect, useMemo, useState } from 'react'
import { BellOff, BellRing, Clock, Plus, Send, Trash2 } from 'lucide-react'
import { DAY_SHORT } from '../../lib/dates'
import { db, useTable, useTableMissing } from '../../lib/store'
import { disablePush, enablePush, getPushState, sendTestPush, type PushState } from '../../lib/push'
import { toast } from '../../lib/toast'
import { Button, Chip, Field, IconButton, Input, Segmented, Sheet, Spinner, cx } from '../../components/ui'
import type { Reminder } from '../../lib/types'

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul'

function daysLabel(days: number[]) {
  const d = [...new Set(days)].sort()
  if (d.length === 7) return 'Her gün'
  if (d.join() === '0,1,2,3,4') return 'Hafta içi'
  if (d.join() === '5,6') return 'Hafta sonu'
  return d.map((i) => DAY_SHORT[i]).join(', ')
}

export function RemindersSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reminders = useTable('reminders')
  const missing = useTableMissing('reminders')
  const [editing, setEditing] = useState<Reminder | 'new' | null>(null)

  const sorted = useMemo(() => [...reminders].sort((a, b) => a.remind_at.localeCompare(b.remind_at)), [reminders])

  const close = () => {
    setEditing(null)
    onClose()
  }

  return (
    <Sheet open={open} onClose={close} title={editing ? (editing === 'new' ? 'Yeni Hatırlatıcı' : 'Hatırlatıcıyı Düzenle') : 'Hatırlatıcılar'}>
      {editing ? (
        <ReminderForm reminder={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <div className="space-y-5">
          <PushPanel open={open} />

          {missing ? (
            <p className="rounded-xl border border-warn/30 bg-warn/10 px-3.5 py-3 text-[13px] text-warn">
              Hatırlatıcı tablosu bulunamadı. Supabase SQL Editor'de <b>supabase-reminders.sql</b> dosyasını çalıştır.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-2">Hatırlatıcılarım</p>
              {sorted.length === 0 && (
                <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-3">
                  Henüz hatırlatıcı yok. Ör. “Vakum egzersizini unutma” · 09:00
                </p>
              )}
              {sorted.map((r) => (
                <ReminderRow key={r.id} reminder={r} onEdit={() => setEditing(r)} />
              ))}
              <Button className="w-full" onClick={() => setEditing('new')}>
                <Plus />
                Hatırlatıcı Ekle
              </Button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}

function ReminderRow({ reminder: r, onEdit }: { reminder: Reminder; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-card-2 py-2.5 pr-3 pl-4">
      <button onClick={onEdit} className={cx('min-w-0 flex-1 text-left transition', !r.enabled && 'opacity-45')}>
        <div className="text-xl font-semibold tabular-nums">{r.remind_at}</div>
        <div className="truncate text-[13px] text-ink-2">
          {r.title} <span className="text-ink-3">· {daysLabel(r.days)}</span>
        </div>
      </button>
      <Switch checked={r.enabled} label={r.enabled ? 'Pasif yap' : 'Aktif yap'} onChange={(v) => db.update('reminders', r.id, { enabled: v, updated_at: new Date().toISOString() })} />
    </div>
  )
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full border transition-colors', checked ? 'border-ok/60 bg-ok/80' : 'border-line bg-[#2a2a2f]')}
    >
      <span className={cx('absolute top-0.5 left-0.5 size-[22px] rounded-full bg-ink shadow transition-transform', checked && 'translate-x-5')} />
    </button>
  )
}

function ReminderForm({ reminder, onDone }: { reminder: Reminder | null; onDone: () => void }) {
  const [title, setTitle] = useState(reminder?.title ?? '')
  const [time, setTime] = useState(reminder?.remind_at ?? '09:00')
  const [days, setDays] = useState<number[]>(reminder?.days ?? ALL_DAYS)
  const [mode, setMode] = useState<'daily' | 'custom'>(reminder && reminder.days.length < 7 ? 'custom' : 'daily')
  const [enabled, setEnabled] = useState(reminder?.enabled ?? true)
  const [busy, setBusy] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)

  const effDays = mode === 'daily' ? ALL_DAYS : [...days].sort()
  const valid = title.trim() && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && effDays.length > 0

  const save = async () => {
    if (!valid) return
    setBusy(true)
    try {
      const values = {
        title: title.trim(),
        remind_at: time,
        days: effDays,
        enabled,
        timezone: timezone(),
        updated_at: new Date().toISOString(),
      }
      if (reminder) {
        // Saat/gün değiştiyse bugün tekrar gönderilebilsin
        const changed = reminder.remind_at !== time || reminder.days.join() !== effDays.join()
        await db.update('reminders', reminder.id, changed ? { ...values, last_sent_on: null } : values)
      } else await db.insert('reminders', values)
      toast(reminder ? 'Hatırlatıcı güncellendi' : 'Hatırlatıcı eklendi', 'success')
      onDone()
    } finally {
      setBusy(false)
    }
  }

  const del = async () => {
    if (!reminder) return
    await db.remove('reminders', reminder.id)
    toast('Hatırlatıcı silindi')
    onDone()
  }

  const toggleDay = (i: number) => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))

  return (
    <div className="space-y-4">
      <Field label="Başlık">
        <Input autoFocus={!reminder} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ör. Vakum egzersizini unutma" />
      </Field>
      <Field label="Saat">
        <Input type="time" value={time} onChange={(e) => setTime(e.target.value.slice(0, 5))} className="text-lg font-semibold tabular-nums [color-scheme:dark]" />
      </Field>
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-ink-2">Tekrar</span>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'daily', label: 'Her gün' },
            { value: 'custom', label: 'Seçili günler' },
          ]}
        />
        {mode === 'custom' && (
          <div className="grid grid-cols-7 gap-1.5 pt-1">
            {DAY_SHORT.map((d, i) => (
              <Chip key={d} active={days.includes(i)} onClick={() => toggleDay(i)} className="justify-center px-0">
                {d}
              </Chip>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between rounded-xl border border-line bg-card-2 px-4 py-3">
        <span className="text-sm">{enabled ? 'Aktif' : 'Pasif'}</span>
        <Switch checked={enabled} onChange={setEnabled} label="Aktif / Pasif" />
      </div>

      <div className="flex gap-2 pt-1">
        {reminder &&
          (confirmDel ? (
            <Button variant="danger" onClick={del}>
              Silmeyi onayla
            </Button>
          ) : (
            <IconButton label="Sil" onClick={() => setConfirmDel(true)} className="size-11 border border-line text-bad">
              <Trash2 />
            </IconButton>
          ))}
        <Button variant="ghost" onClick={onDone}>
          Vazgeç
        </Button>
        <Button variant="primary" className="flex-1" onClick={save} disabled={!valid || busy}>
          {busy ? <Spinner className="border-bg/30 border-t-bg" /> : <Clock />}
          Kaydet
        </Button>
      </div>
    </div>
  )
}

const STATE_TEXT: Record<PushState, string> = {
  unsupported: 'Bu tarayıcı bildirimleri desteklemiyor.',
  'ios-install': "iPhone'da bildirim için önce Safari → Paylaş → “Ana Ekrana Ekle” ile uygulamayı kur, sonra oradan aç.",
  'no-key': "VITE_VAPID_PUBLIC_KEY tanımlı değil: Vercel → Settings → Environment Variables'a ekleyip Redeploy yap.",
  denied: 'Bildirim izni reddedilmiş. Tarayıcı / telefon ayarlarından bu site için bildirimlere izin ver.',
  off: 'Bu cihazda bildirimler kapalı.',
  on: 'Bu cihazda bildirimler açık. Uygulama kapalıyken de gelir.',
}

function PushPanel({ open }: { open: boolean }) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState<'enable' | 'disable' | 'test' | null>(null)

  const refresh = useCallback(() => getPushState().then(setState), [])
  useEffect(() => {
    if (open) refresh()
  }, [open, refresh])

  const run = async (kind: 'enable' | 'disable' | 'test') => {
    // Engelleyen durumda butonu pasif bırakmak yerine nedenini göster
    if (kind === 'enable' && state && ['unsupported', 'ios-install', 'no-key', 'denied'].includes(state))
      return toast(STATE_TEXT[state], 'error')
    if (kind === 'test' && state !== 'on') return toast('Önce “Bildirimleri Aç”a dokun ve izin ver.', 'error')
    setBusy(kind)
    try {
      if (kind === 'enable') {
        await enablePush()
        toast('Bildirimler açıldı', 'success')
      } else if (kind === 'disable') {
        await disablePush()
        toast('Bu cihazda bildirimler kapatıldı')
      } else {
        const n = await sendTestPush()
        toast(`Test bildirimi gönderildi (${n} cihaz)`, 'success')
      }
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(null)
      refresh()
    }
  }

  const on = state === 'on'
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-card-2 p-4">
      <div className="flex items-start gap-3">
        <span className={cx('mt-0.5 [&>svg]:size-5', on ? 'text-ok' : 'text-ink-3')}>{on ? <BellRing /> : <BellOff />}</span>
        <div className="min-w-0">
          <div className="text-sm font-medium">Bildirimler</div>
          <div className="text-[13px] text-ink-2">{state ? STATE_TEXT[state] : '…'}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {on ? (
          <Button onClick={() => run('disable')} disabled={!!busy}>
            {busy === 'disable' ? <Spinner /> : <BellOff />}
            Kapat
          </Button>
        ) : (
          <Button variant="primary" onClick={() => run('enable')} disabled={!!busy}>
            {busy === 'enable' ? <Spinner className="border-bg/30 border-t-bg" /> : <BellRing />}
            Bildirimleri Aç
          </Button>
        )}
        <Button onClick={() => run('test')} disabled={!!busy} className={cx(!on && 'opacity-60')}>
          {busy === 'test' ? <Spinner /> : <Send />}
          Test Bildirimi Gönder
        </Button>
      </div>
    </div>
  )
}
