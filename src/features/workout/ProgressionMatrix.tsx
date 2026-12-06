import { useEffect, useMemo, useRef } from 'react'
import { Table2, Trophy } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { fmtShort } from '../../lib/dates'
import { useTable } from '../../lib/store'
import { fmtNum, nextTarget } from '../../lib/workout'
import { Card, CardHeader, Empty, cx } from '../../components/ui'
import type { SessionExercise, WorkoutTemplate } from '../../lib/types'

/**
 * Tarih endeksli, boşluksuz yan yana tablo.
 * Sadece antrenman yapılan tarihler sütun olur; dinlenme günleri atlanır.
 */
export function ProgressionMatrix({ template }: { template: WorkoutTemplate }) {
  const { selectedDate, setSelectedDate } = useApp()
  const allEx = useTable('template_exercises')
  const sessions = useTable('workout_sessions')
  const sessEx = useTable('session_exercises')
  const scroller = useRef<HTMLDivElement>(null)

  const exercises = useMemo(
    () => allEx.filter((e) => e.template_id === template.id).sort((a, b) => a.sort_order - b.sort_order),
    [allEx, template.id],
  )
  const cols = useMemo(
    () => sessions.filter((s) => s.template_id === template.id).sort((a, b) => a.date.localeCompare(b.date)),
    [sessions, template.id],
  )
  const cell = useMemo(() => {
    const m = new Map<string, SessionExercise>()
    const ids = new Set(cols.map((c) => c.id))
    sessEx.forEach((x) => ids.has(x.session_id) && m.set(`${x.session_id}:${x.exercise_id}`, x))
    return m
  }, [sessEx, cols])

  // Rekor hücreleri: o güne kadarki en yüksek ağırlığı aşan kayıtlar
  const prCells = useMemo(() => {
    const set = new Set<string>()
    const best = new Map<string, number>()
    for (const c of cols) {
      for (const ex of exercises) {
        const x = cell.get(`${c.id}:${ex.id}`)
        if (!x || !x.weight_kg) continue
        const b = best.get(ex.id)
        if (b != null && x.weight_kg > b) set.add(`${c.id}:${ex.id}`)
        if (b == null || x.weight_kg > b) best.set(ex.id, x.weight_kg)
      }
    }
    return set
  }, [cols, exercises, cell])

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [cols.length, template.id])

  const latestFor = (exId: string) => {
    for (let i = cols.length - 1; i >= 0; i--) {
      const c = cell.get(`${cols[i].id}:${exId}`)
      if (c) return c
    }
  }

  return (
    <Card>
      <CardHeader icon={<Table2 />} title={`Gelişim Tablosu · ${template.name}`} right={<span className="text-xs text-ink-3 tabular-nums">{cols.length} antrenman</span>} />
      {cols.length === 0 ? (
        <Empty text="Bu şablonla kaydedilmiş antrenman yok. İlk antrenmanını kaydettiğinde burada tarih sütunları oluşacak." />
      ) : (
        <div ref={scroller} className="scrollbar-none overflow-x-auto pb-2">
          <table className="border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-[150px] border-b border-line bg-card px-4 py-2 text-[11px] font-medium text-ink-3">Hareket</th>
                {cols.map((c) => (
                  <th key={c.id} className="border-b border-line px-1 py-2">
                    <button
                      onClick={() => setSelectedDate(c.date)}
                      className={cx(
                        'w-full rounded-md px-2 py-0.5 text-center text-[11px] font-semibold whitespace-nowrap tabular-nums transition',
                        c.date === selectedDate ? 'bg-accent text-bg' : 'text-ink-2 hover:text-ink',
                      )}
                    >
                      {fmtShort(c.date)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {exercises.map((ex) => {
                const target = nextTarget(latestFor(ex.id), ex.target_reps)
                return (
                  <tr key={ex.id}>
                    <td className="sticky left-0 z-10 max-w-[170px] border-b border-line bg-card px-4 py-2.5 align-top">
                      <div className="truncate text-[13px] font-medium">{ex.name}</div>
                      {target && <div className="truncate text-[11px] text-ok/90">Hedef: {target}</div>}
                      {ex.form_note && <div className="truncate text-[11px] text-ink-3 italic">{ex.form_note}</div>}
                    </td>
                    {cols.map((c) => {
                      const x = cell.get(`${c.id}:${ex.id}`)
                      return (
                        <td
                          key={c.id}
                          className={cx('min-w-[92px] border-b border-line px-2 py-2.5 text-center align-top', c.date === selectedDate && 'bg-card-2')}
                        >
                          {x ? (
                            <>
                              <div className="flex items-center justify-center gap-1 text-[13px] font-semibold whitespace-nowrap tabular-nums">
                                {prCells.has(`${c.id}:${ex.id}`) && <Trophy className="size-3 text-ok" aria-label="Kişisel rekor" />}
                                {x.weight_kg ? `${fmtNum(x.weight_kg)}kg` : 'VA'}
                              </div>
                              <div className="text-[11px] whitespace-nowrap text-ink-2 tabular-nums">× {x.reps.join(', ') || '—'}</div>
                            </>
                          ) : (
                            <span className="text-ink-3">·</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
