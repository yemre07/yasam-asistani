import { useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { db, dropWhere } from '../../lib/store'
import { Button, Field, IconButton, Input, Segmented, Sheet } from '../../components/ui'
import type { Habit } from '../../lib/types'

export function HabitEditor({ habit, open, onClose, nextOrder }: { habit: Habit | null; open: boolean; onClose: () => void; nextOrder: number }) {
  const { today } = useApp()
  const [name, setName] = useState(habit?.name ?? '')
  const [kind, setKind] = useState<Habit['kind']>(habit?.kind ?? 'weekly')
  const [target, setTarget] = useState(habit?.weekly_target ?? 4)
  const [start, setStart] = useState(habit?.streak_start ?? today)
  const [confirmDel, setConfirmDel] = useState(false)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const values = { name: name.trim(), kind, weekly_target: target, streak_start: start }
      if (habit) await db.update('habits', habit.id, values)
      else await db.insert('habits', { ...values, sort_order: nextOrder })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  const del = async () => {
    if (!habit) return
    await db.remove('habits', habit.id)
    dropWhere('habit_logs', (l) => l.habit_id === habit.id)
    dropWhere('habit_resets', (r) => r.habit_id === habit.id)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={habit ? 'Alışkanlığı Düzenle' : 'Yeni Alışkanlık'}
      footer={
        <div className="flex gap-2">
          {habit &&
            (confirmDel ? (
              <Button variant="danger" onClick={del}>
                Silmeyi onayla
              </Button>
            ) : (
              <IconButton label="Sil" onClick={() => setConfirmDel(true)} className="size-11 border border-line text-bad">
                <Trash2 />
              </IconButton>
            ))}
          <Button variant="primary" className="flex-1" onClick={save} disabled={!name.trim() || busy}>
            Kaydet
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Ad">
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. İngilizce çalış, Sigarasız gün" />
        </Field>

        <Field label="Takip tipi">
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'weekly', label: 'Haftalık hedef' },
              { value: 'streak', label: 'Gün sayacı' },
            ]}
          />
        </Field>

        {kind === 'weekly' ? (
          <Field label="Haftalık hedef" hint="Aktif haftada kaç gün yapmak istiyorsun?">
            <div className="flex items-center gap-3">
              <IconButton label="Azalt" onClick={() => setTarget((t) => Math.max(1, t - 1))} className="size-11 border border-line bg-card-2">
                <Minus />
              </IconButton>
              <div className="flex-1 text-center text-2xl font-semibold tabular-nums">{target} <span className="text-sm font-normal text-ink-2">gün / hafta</span></div>
              <IconButton label="Artır" onClick={() => setTarget((t) => Math.min(7, t + 1))} className="size-11 border border-line bg-card-2">
                <Plus />
              </IconButton>
            </div>
          </Field>
        ) : (
          <Field label="Seri başlangıç tarihi" hint="Sayacın hangi günden itibaren sayılacağı.">
            <Input type="date" value={start} max={today} onChange={(e) => setStart(e.target.value || today)} />
          </Field>
        )}
      </div>
    </Sheet>
  )
}
