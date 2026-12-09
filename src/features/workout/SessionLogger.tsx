import { useMemo, useRef, useState } from 'react'
import { celebrate } from '../../lib/delight'
import { CalendarClock, CheckCircle2, ClipboardList, Copy, Minus, Plus, Target, Trash2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { fmt } from '../../lib/dates'
import { db, dropWhere, useTable } from '../../lib/store'
import { fmtNum, fmtSets, nextTarget, parseNum } from '../../lib/workout'
import { toast } from '../../lib/toast'
import { Button, Card, CardHeader, IconButton, cx } from '../../components/ui'
import type { SessionExercise, TemplateExercise, WorkoutTemplate } from '../../lib/types'

const FUTURE_MSG = 'Gelecek günler için antrenman kaydı girilemez'

type Draft = Record<string, { weight: string; reps: string[] }>

const cellCls =
  'h-10 w-full min-w-0 rounded-lg border border-line bg-card-2 text-center text-[15px] font-medium tabular-nums outline-none placeholder:font-normal placeholder:text-ink-3/70 focus:border-[#4a4a52]'

export function SessionLogger({ template }: { template: WorkoutTemplate }) {
  const { selectedDate, today } = useApp()
  /** Gelecek günler için antrenman kaydı girilemez */
  const isFuture = selectedDate > today
  const allEx = useTable('template_exercises')
  const sessions = useTable('workout_sessions')
  const sessEx = useTable('session_exercises')

  const exercises = useMemo(
    () => allEx.filter((e) => e.template_id === template.id).sort((a, b) => a.sort_order - b.sort_order),
    [allEx, template.id],
  )
  const session = sessions.find((s) => s.template_id === template.id && s.date === selectedDate)
  const prevSession = useMemo(
    () =>
      sessions
        .filter((s) => s.template_id === template.id && s.date < selectedDate)
        .sort((a, b) => b.date.localeCompare(a.date))[0],
    [sessions, template.id, selectedDate],
  )
  const prevMap = useMemo(() => {
    const m = new Map<string, SessionExercise>()
    if (prevSession) sessEx.filter((x) => x.session_id === prevSession.id).forEach((x) => m.set(x.exercise_id, x))
    return m
  }, [sessEx, prevSession])

  const initialDraft = (): Draft => {
    const d: Draft = {}
    for (const ex of exercises) {
      const cur = session && sessEx.find((x) => x.session_id === session.id && x.exercise_id === ex.id)
      d[ex.id] = cur
        ? { weight: cur.weight_kg ? fmtNum(cur.weight_kg) : '', reps: cur.reps.map(String) }
        : { weight: '', reps: Array(Math.max(1, ex.target_sets)).fill('') }
    }
    return d
  }
  const [draft, setDraft] = useState<Draft>(initialDraft)
  const [busy, setBusy] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const saveBtn = useRef<HTMLButtonElement>(null)

  const row = (ex: TemplateExercise) => draft[ex.id] ?? { weight: '', reps: Array(Math.max(1, ex.target_sets)).fill('') }
  const setRow = (id: string, r: Draft[string]) => setDraft((d) => ({ ...d, [id]: r }))

  const copyPrev = () => {
    const d: Draft = { ...draft }
    for (const ex of exercises) {
      const p = prevMap.get(ex.id)
      if (p) d[ex.id] = { weight: p.weight_kg ? fmtNum(p.weight_kg) : '', reps: p.reps.map(String) }
    }
    setDraft(d)
  }

  const save = async () => {
    if (isFuture) return toast(FUTURE_MSG, 'error')
    const rows = exercises
      .map((ex) => {
        const r = row(ex)
        const w = r.weight.trim() ? parseNum(r.weight) : 0
        const reps = r.reps.map((x) => parseInt(x, 10)).filter((n) => Number.isFinite(n) && n > 0)
        return { ex, w: Number.isFinite(w) ? w : 0, reps }
      })
    const filled = rows.filter((r) => r.reps.length || r.w)
    if (!filled.length) return toast('En az bir hareket için ağırlık veya tekrar gir', 'error')

    // Kişisel rekor tespiti: bu hareketin daha önceki en yüksek ağırlığı
    const prs = filled.filter((r) => {
      const prevMax = Math.max(
        0,
        ...sessEx.filter((x) => x.exercise_id === r.ex.id && x.session_id !== session?.id).map((x) => x.weight_kg),
      )
      return prevMax > 0 && r.w > prevMax
    })

    setBusy(true)
    try {
      const s = session ?? (await db.insert('workout_sessions', { template_id: template.id, date: selectedDate }))
      for (const r of rows) {
        const existing = sessEx.find((x) => x.session_id === s.id && x.exercise_id === r.ex.id)
        if (r.reps.length || r.w) {
          await db.upsert('session_exercises', { session_id: s.id, exercise_id: r.ex.id, weight_kg: r.w, reps: r.reps }, 'session_id,exercise_id')
        } else if (existing) {
          await db.remove('session_exercises', existing.id)
        }
      }
      if (!session || prs.length) celebrate(saveBtn.current, prs.length ? 34 : 22)
      if (prs.length) toast(`Yeni rekor: ${prs.map((p) => `${p.ex.name} ${fmtNum(p.w)}kg`).join(', ')}`, 'success')
      else toast(session ? 'Antrenman güncellendi' : 'Antrenman kaydedildi. Eline sağlık!', 'success')
    } finally {
      setBusy(false)
    }
  }

  const deleteSession = async () => {
    if (!session) return
    await db.remove('workout_sessions', session.id)
    dropWhere('session_exercises', (x) => x.session_id === session.id)
    setDraft(Object.fromEntries(exercises.map((ex) => [ex.id, { weight: '', reps: Array(Math.max(1, ex.target_sets)).fill('') }])))
    setConfirmDel(false)
    toast('Antrenman silindi')
  }

  return (
    <Card>
      <CardHeader
        icon={session ? <CheckCircle2 className="text-ok" /> : <ClipboardList />}
        title={`${template.name} · ${fmt(selectedDate, 'd MMM EEEE')}`}
        right={
          prevSession && !isFuture && (
            <Button size="sm" variant="ghost" onClick={copyPrev} title="Önceki antrenmanın değerlerini kopyala">
              <Copy />
              Öncekini kopyala
            </Button>
          )
        }
      />
      {isFuture && (
        <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[13px] text-warn">
          <CalendarClock className="size-4 shrink-0" />
          {FUTURE_MSG}
        </div>
      )}
      {exercises.length === 0 && <p className="px-4 pb-4 text-sm text-ink-3">Bu şablonda hareket yok. “Şablonlar” menüsünden ekleyebilirsin.</p>}

      <fieldset disabled={isFuture} className={cx('min-w-0 divide-y divide-line', isFuture && 'opacity-50')}>
        {exercises.map((ex) => {
          const r = row(ex)
          const prev = prevMap.get(ex.id)
          const target = nextTarget(prev, ex.target_reps)
          return (
            <div key={ex.id} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0 truncate text-[15px] font-medium">{ex.name}</div>
                <div className="shrink-0 text-xs text-ink-3 tabular-nums">
                  {ex.target_sets} × {ex.target_reps}
                </div>
              </div>
              {(prev || target) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                  {prev && <span className="text-ink-3">Önceki: {fmtSets(prev)}</span>}
                  {target && (
                    <span className="inline-flex items-center gap-1 text-ok/90">
                      <Target className="size-3" />
                      Hedef: {target}
                    </span>
                  )}
                </div>
              )}
              <FormNote exercise={ex} />

              <div className="mt-2 flex items-center gap-2">
                <div className="relative w-[84px] shrink-0">
                  <input
                    inputMode="decimal"
                    value={r.weight}
                    placeholder={prev?.weight_kg ? fmtNum(prev.weight_kg) : 'kg'}
                    onChange={(e) => setRow(ex.id, { ...r, weight: e.target.value })}
                    className={cx(cellCls, 'pr-6')}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[11px] text-ink-3">kg</span>
                </div>
                <span className="text-ink-3">×</span>
                <div className="flex min-w-0 flex-1 gap-1.5">
                  {r.reps.map((rep, i) => (
                    <input
                      key={i}
                      inputMode="numeric"
                      value={rep}
                      placeholder={prev?.reps[i] != null ? String(prev.reps[i]) : `${i + 1}.`}
                      onChange={(e) => {
                        const reps = [...r.reps]
                        reps[i] = e.target.value.replace(/\D/g, '')
                        setRow(ex.id, { ...r, reps })
                      }}
                      className={cellCls}
                    />
                  ))}
                </div>
                <div className="flex shrink-0 flex-col">
                  <button
                    aria-label="Set ekle"
                    onClick={() => r.reps.length < 10 && setRow(ex.id, { ...r, reps: [...r.reps, ''] })}
                    className="flex h-5 w-7 items-center justify-center rounded text-ink-3 hover:text-ink"
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    aria-label="Set çıkar"
                    onClick={() => r.reps.length > 1 && setRow(ex.id, { ...r, reps: r.reps.slice(0, -1) })}
                    className="flex h-5 w-7 items-center justify-center rounded text-ink-3 hover:text-ink"
                  >
                    <Minus className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </fieldset>

      {exercises.length > 0 && (
        <div className="flex gap-2 border-t border-line p-3">
          {session &&
            (confirmDel ? (
              <Button variant="danger" onClick={deleteSession}>
                Silmeyi onayla
              </Button>
            ) : (
              <IconButton label="Antrenmanı sil" onClick={() => setConfirmDel(true)} className="size-11 border border-line text-bad">
                <Trash2 />
              </IconButton>
            ))}
          <Button
            ref={saveBtn}
            variant="primary"
            className="flex-1"
            onClick={save}
            disabled={busy || isFuture}
            title={isFuture ? FUTURE_MSG : undefined}
          >
            {isFuture ? <CalendarClock /> : null}
            {isFuture ? 'Gelecek gün kilitli' : session ? 'Güncelle' : 'Antrenmanı Kaydet'}
          </Button>
        </div>
      )}
    </Card>
  )
}

/** Hareket bazlı kısa form notu, satır içinde düzenlenebilir */
function FormNote({ exercise }: { exercise: TemplateExercise }) {
  const [v, setV] = useState(exercise.form_note)
  const [editing, setEditing] = useState(false)
  const commit = async () => {
    setEditing(false)
    if (v.trim() !== exercise.form_note) await db.update('template_exercises', exercise.id, { form_note: v.trim() })
  }
  if (editing)
    return (
      <input
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        placeholder="Form notu (ör. dirsekleri sabit tut)"
        className="mt-1 h-8 w-full rounded-lg border border-line bg-card-2 px-2.5 text-xs outline-none placeholder:text-ink-3"
      />
    )
  return (
    <button onClick={() => (setV(exercise.form_note), setEditing(true))} className="mt-0.5 block max-w-full truncate text-left text-xs text-ink-2 italic hover:text-ink">
      {exercise.form_note ? `“${exercise.form_note}”` : <span className="text-ink-3 not-italic">+ form notu ekle</span>}
    </button>
  )
}
