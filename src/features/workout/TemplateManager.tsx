import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { db, dropWhere, useTable } from '../../lib/store'
import { Button, Field, IconButton, Input, Sheet, cx } from '../../components/ui'
import type { TemplateExercise, WorkoutTemplate } from '../../lib/types'

export function TemplateManager({ open, onClose }: { open: boolean; onClose: () => void }) {
  const templates = useTable('workout_templates')
  const allEx = useTable('template_exercises')
  const [editId, setEditId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')

  const sorted = useMemo(
    () => [...templates].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)),
    [templates],
  )
  const editing = sorted.find((t) => t.id === editId)

  const addTemplate = async () => {
    const name = newName.trim()
    if (!name) return
    const t = await db.insert('workout_templates', { name, sort_order: sorted.length })
    setNewName('')
    setEditId(t.id)
  }

  const move = async (i: number, dir: -1 | 1) => {
    const a = sorted[i]
    const b = sorted[i + dir]
    if (!a || !b) return
    await Promise.all([db.update('workout_templates', a.id, { sort_order: i + dir }), db.update('workout_templates', b.id, { sort_order: i })])
  }

  const close = () => {
    setEditId(null)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={
        editing ? (
          <button onClick={() => setEditId(null)} className="-ml-1 flex items-center gap-1 text-ink-2 hover:text-ink">
            <ChevronLeft className="size-4" />
            Şablonlar
          </button>
        ) : (
          'Antrenman Şablonları'
        )
      }
    >
      {editing ? (
        <TemplateEditor key={editing.id} template={editing} exercises={allEx.filter((e) => e.template_id === editing.id)} onDeleted={() => setEditId(null)} />
      ) : (
        <div className="space-y-4">
          <ul className="overflow-hidden rounded-2xl border border-line">
            {sorted.map((t, i) => {
              const n = allEx.filter((e) => e.template_id === t.id).length
              return (
                <li key={t.id} className={cx('flex items-center gap-1 pr-2', i > 0 && 'border-t border-line')}>
                  <button onClick={() => setEditId(t.id)} className="flex min-w-0 flex-1 items-center justify-between px-4 py-3 text-left hover:bg-card-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{t.name}</div>
                      <div className="text-xs text-ink-3">{n} hareket</div>
                    </div>
                    <ChevronRight className="size-4 text-ink-3" />
                  </button>
                  <IconButton label="Yukarı taşı" disabled={i === 0} onClick={() => move(i, -1)} className="size-8">
                    <ArrowUp />
                  </IconButton>
                  <IconButton label="Aşağı taşı" disabled={i === sorted.length - 1} onClick={() => move(i, 1)} className="size-8">
                    <ArrowDown />
                  </IconButton>
                </li>
              )
            })}
            {sorted.length === 0 && <li className="px-4 py-3 text-sm text-ink-3">Henüz şablon yok.</li>}
          </ul>

          <div className="flex gap-2">
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Yeni gün adı (ör. Upper C, Push)" onKeyDown={(e) => e.key === 'Enter' && addTemplate()} />
            <Button onClick={addTemplate} disabled={!newName.trim()}>
              <Plus />
              Ekle
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function TemplateEditor({ template, exercises, onDeleted }: { template: WorkoutTemplate; exercises: TemplateExercise[]; onDeleted: () => void }) {
  const [name, setName] = useState(template.name)
  const [confirmDel, setConfirmDel] = useState(false)
  const list = [...exercises].sort((a, b) => a.sort_order - b.sort_order)

  const saveName = () => name.trim() && name.trim() !== template.name && db.update('workout_templates', template.id, { name: name.trim() })

  const addExercise = () =>
    db.insert('template_exercises', {
      template_id: template.id,
      name: 'Yeni hareket',
      target_sets: 3,
      target_reps: '8-10',
      form_note: '',
      sort_order: list.length ? Math.max(...list.map((e) => e.sort_order)) + 1 : 0,
    })

  const move = async (i: number, dir: -1 | 1) => {
    const next = [...list]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    await Promise.all(next.map((e, k) => (e.sort_order !== k ? db.update('template_exercises', e.id, { sort_order: k }) : null)))
  }

  const deleteTemplate = async () => {
    const sessionIds = new Set<string>()
    await db.remove('workout_templates', template.id)
    dropWhere('template_exercises', (e) => e.template_id === template.id)
    dropWhere('workout_sessions', (s) => (s.template_id === template.id ? (sessionIds.add(s.id), true) : false))
    dropWhere('session_exercises', (x) => sessionIds.has(x.session_id))
    onDeleted()
  }

  return (
    <div className="space-y-4">
      <Field label="Gün adı">
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} />
      </Field>

      <div className="space-y-2">
        <p className="text-xs font-medium text-ink-2">Hareketler</p>
        {list.map((ex, i) => (
          <ExerciseRow key={ex.id} ex={ex} first={i === 0} last={i === list.length - 1} onMove={(d) => move(i, d)} />
        ))}
        <Button className="w-full" onClick={addExercise}>
          <Plus />
          Hareket Ekle
        </Button>
      </div>

      <div className="border-t border-line pt-4">
        {confirmDel ? (
          <div className="space-y-2">
            <p className="text-xs text-ink-2">Bu şablona ait tüm antrenman kayıtları da silinecek. Emin misin?</p>
            <div className="flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={() => setConfirmDel(false)}>
                Vazgeç
              </Button>
              <Button variant="danger" className="flex-1" onClick={deleteTemplate}>
                Şablonu sil
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="danger" className="w-full" onClick={() => setConfirmDel(true)}>
            <Trash2 />
            Şablonu Sil
          </Button>
        )}
      </div>
    </div>
  )
}

function ExerciseRow({ ex, first, last, onMove }: { ex: TemplateExercise; first: boolean; last: boolean; onMove: (d: -1 | 1) => void }) {
  const [name, setName] = useState(ex.name)
  const [sets, setSets] = useState(String(ex.target_sets))
  const [reps, setReps] = useState(ex.target_reps)
  const [note, setNote] = useState(ex.form_note)
  const [confirm, setConfirm] = useState(false)

  const commit = () => {
    const patch: Partial<TemplateExercise> = {}
    if (name.trim() && name.trim() !== ex.name) patch.name = name.trim()
    const s = Math.min(10, Math.max(1, parseInt(sets, 10) || ex.target_sets))
    if (s !== ex.target_sets) patch.target_sets = s
    if (reps.trim() && reps.trim() !== ex.target_reps) patch.target_reps = reps.trim()
    if (note.trim() !== ex.form_note) patch.form_note = note.trim()
    setSets(String(s))
    if (Object.keys(patch).length) db.update('template_exercises', ex.id, patch)
  }

  const small = 'h-9 rounded-lg border border-line bg-card px-2.5 text-sm outline-none focus:border-[#4a4a52] placeholder:text-ink-3'

  return (
    <div className="space-y-2 rounded-xl border border-line bg-card-2 p-2.5">
      <div className="flex items-center gap-1.5">
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={commit} className={cx(small, 'min-w-0 flex-1 font-medium')} placeholder="Hareket adı" />
        <IconButton label="Yukarı" disabled={first} onClick={() => onMove(-1)} className="size-8">
          <ArrowUp />
        </IconButton>
        <IconButton label="Aşağı" disabled={last} onClick={() => onMove(1)} className="size-8">
          <ArrowDown />
        </IconButton>
        {confirm ? (
          <button
            onClick={async () => {
              await db.remove('template_exercises', ex.id)
              dropWhere('session_exercises', (x) => x.exercise_id === ex.id)
            }}
            className="h-8 rounded-lg px-2 text-xs font-medium text-bad hover:bg-card">
            Sil?
          </button>
        ) : (
          <IconButton label="Sil" onClick={() => setConfirm(true)} className="size-8 text-bad/80">
            <Trash2 />
          </IconButton>
        )}
      </div>
      <div className="flex items-center gap-1.5 text-xs text-ink-3">
        <input inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value.replace(/\D/g, ''))} onBlur={commit} className={cx(small, 'w-12 text-center')} />
        set ×
        <input value={reps} onChange={(e) => setReps(e.target.value)} onBlur={commit} className={cx(small, 'w-20 text-center')} placeholder="8-10" />
        tekrar
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} onBlur={commit} className={cx(small, 'w-full text-xs')} placeholder="Form notu (ör. sırt düz, yavaş indir)" />
    </div>
  )
}
