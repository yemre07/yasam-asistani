import type { SessionExercise } from './types'

export const fmtNum = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
export const parseNum = (s: string) => {
  const n = Number(s.replace(',', '.').trim())
  return Number.isFinite(n) ? n : NaN
}

export function parseRepRange(s: string): { min: number; max: number } | null {
  const m = s.match(/^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/)
  if (!m) return null
  const min = Number(m[1])
  const max = m[2] ? Number(m[2]) : min
  return { min: Math.min(min, max), max: Math.max(min, max) }
}

/** 80kg × 8, 8, 7 */
export function fmtSets(se: Pick<SessionExercise, 'weight_kg' | 'reps'>) {
  const reps = se.reps.join(', ')
  if (!se.weight_kg) return reps ? `${reps} tekrar` : '—'
  return reps ? `${fmtNum(se.weight_kg)}kg × ${reps}` : `${fmtNum(se.weight_kg)}kg`
}

/**
 * Basit çift-progresyon (double progression) önerisi:
 * Tüm setler aralığın üstüne ulaştıysa ağırlığı artır, değilse aynı ağırlıkta +1 tekrar hedefle.
 */
export function nextTarget(prev: Pick<SessionExercise, 'weight_kg' | 'reps'> | undefined, targetReps: string): string | null {
  if (!prev || !prev.reps.length) return null
  const range = parseRepRange(targetReps)
  const w = prev.weight_kg
  const minRep = Math.min(...prev.reps)
  if (!range) return w ? `${fmtNum(w)}kg × ${minRep}+` : `${minRep}+ tekrar`
  if (prev.reps.every((r) => r >= range.max)) {
    if (!w) return `${range.max + 1}+ tekrar`
    const inc = w >= 40 ? 2.5 : w >= 10 ? 1.25 : 1
    return `${fmtNum(w + inc)}kg × ${range.min}`
  }
  const goal = Math.min(range.max, minRep + 1)
  return w ? `${fmtNum(w)}kg × ${goal}` : `${goal} tekrar`
}
