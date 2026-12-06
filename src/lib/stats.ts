import { addDaysISO, daysBetween, weekDays } from './dates'
import type { BodyWeight, Habit, HabitLog, HabitReset, ISODate, Meal, WorkoutSession } from './types'

/** Streak gün sayısı: başlangıçtan bugüne kesintisiz gün */
export const streakDays = (h: Habit, today: ISODate) => Math.max(0, daysBetween(h.streak_start, today))

/**
 * Haftalık alışkanlık başarı oranı.
 * - Haftalık hedefli: min(tik, hedef) / hedef
 * - Streak: haftanın (geçmiş) günlerinden sıfırlama olmayanların oranı
 */
export function weeklyHabitRate(
  habits: Habit[], logs: HabitLog[], resets: HabitReset[], anyDay: ISODate, today: ISODate,
): { rate: number | null; done: number; total: number } {
  const days = weekDays(anyDay)
  const [from, to] = [days[0], days[6]]
  let done = 0
  let total = 0
  for (const h of habits) {
    if (h.archived) continue
    const createdDay = h.created_at.slice(0, 10)
    if (createdDay > to) continue
    if (h.kind === 'weekly') {
      const n = logs.filter((l) => l.habit_id === h.id && l.date >= from && l.date <= to).length
      done += Math.min(n, h.weekly_target)
      total += h.weekly_target
    } else {
      const elapsed = days.filter((d) => d <= today && d >= createdDay)
      const resetDays = new Set(resets.filter((r) => r.habit_id === h.id && r.date >= from && r.date <= to).map((r) => r.date))
      done += elapsed.filter((d) => !resetDays.has(d)).length
      total += elapsed.length
    }
  }
  return { rate: total ? done / total : null, done, total }
}

export const workoutsInWeek = (sessions: WorkoutSession[], anyDay: ISODate) => {
  const days = weekDays(anyDay)
  return sessions.filter((s) => s.date >= days[0] && s.date <= days[6]).length
}

export const CLEAN_TAG = 'Temiz Öğün'
export const cleanMealsInWeek = (meals: Meal[], anyDay: ISODate) => {
  const days = weekDays(anyDay)
  const inWeek = meals.filter((m) => m.date >= days[0] && m.date <= days[6])
  return { clean: inWeek.filter((m) => m.tags.includes(CLEAN_TAG)).length, total: inWeek.length }
}

/** Haftalık kilo değişimi: haftanın son ölçümü − önceki haftanın son ölçümü (yoksa haftanın ilk ölçümü) */
export function weeklyWeightChange(weights: BodyWeight[], anyDay: ISODate) {
  const days = weekDays(anyDay)
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  const inWeek = sorted.filter((w) => w.date >= days[0] && w.date <= days[6])
  if (!inWeek.length) return null
  const last = inWeek[inWeek.length - 1]
  const before = sorted.filter((w) => w.date < days[0]).pop()
  const base = before ?? (inWeek.length > 1 ? inWeek[0] : null)
  if (!base) return { last: last.weight_kg, delta: null as number | null }
  return { last: last.weight_kg, delta: last.weight_kg - base.weight_kg }
}

export const lastNWeeks = (anyDay: ISODate, n: number) =>
  Array.from({ length: n }, (_, i) => weekDays(addDaysISO(anyDay, -7 * (n - 1 - i)))[0])
