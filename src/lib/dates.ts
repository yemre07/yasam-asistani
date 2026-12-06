import {
  addDays, addWeeks, differenceInCalendarDays, format, isSameDay, parseISO, startOfWeek, startOfMonth, endOfMonth,
} from 'date-fns'
import { tr } from 'date-fns/locale'
import type { ISODate } from './types'

export const toISO = (d: Date): ISODate => format(d, 'yyyy-MM-dd')
export const fromISO = (s: ISODate): Date => parseISO(s)
export const todayISO = (): ISODate => toISO(new Date())

export const weekStartOf = (d: Date | ISODate): Date =>
  startOfWeek(typeof d === 'string' ? fromISO(d) : d, { weekStartsOn: 1 })

export const weekStartISO = (d: Date | ISODate): ISODate => toISO(weekStartOf(d))

/** Pazartesi → Pazar, 7 ISO tarih */
export const weekDays = (d: Date | ISODate): ISODate[] => {
  const s = weekStartOf(d)
  return Array.from({ length: 7 }, (_, i) => toISO(addDays(s, i)))
}

export const inWeek = (date: ISODate, anyDayOfWeek: ISODate) => {
  const days = weekDays(anyDayOfWeek)
  return date >= days[0] && date <= days[6]
}

export const addDaysISO = (d: ISODate, n: number) => toISO(addDays(fromISO(d), n))
export const addWeeksISO = (d: ISODate, n: number) => toISO(addWeeks(fromISO(d), n))
export const daysBetween = (a: ISODate, b: ISODate) => differenceInCalendarDays(fromISO(b), fromISO(a))
export const sameDay = (a: ISODate, b: ISODate) => isSameDay(fromISO(a), fromISO(b))

export const monthRange = (d: ISODate): [ISODate, ISODate] => {
  const x = fromISO(d)
  return [toISO(startOfMonth(x)), toISO(endOfMonth(x))]
}
export const monthKey = (d: ISODate) => d.slice(0, 7)

export const DAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

export const fmt = (d: ISODate, pattern: string) => format(fromISO(d), pattern, { locale: tr })
/** 06 Ara */
export const fmtShort = (d: ISODate) => fmt(d, 'dd MMM')
/** 6 Aralık Pazar */
export const fmtLong = (d: ISODate) => fmt(d, 'd MMMM EEEE')
/** 1 – 7 Ara 2026 */
export const fmtWeekRange = (anyDay: ISODate) => {
  const days = weekDays(anyDay)
  const a = fromISO(days[0])
  const b = fromISO(days[6])
  const sameMonth = a.getMonth() === b.getMonth()
  return sameMonth
    ? `${format(a, 'd')} – ${format(b, 'd MMM yyyy', { locale: tr })}`
    : `${format(a, 'd MMM', { locale: tr })} – ${format(b, 'd MMM yyyy', { locale: tr })}`
}
export const fmtMonth = (d: ISODate) => fmt(d, 'LLLL yyyy')

/** Pazartesi = 0 … Pazar = 6 */
export const weekdayIndex = (d: ISODate) => (fromISO(d).getDay() + 6) % 7
export const isSunday = (d: ISODate) => fromISO(d).getDay() === 0

export const dayOfYear = (d: ISODate) => {
  const x = fromISO(d)
  return differenceInCalendarDays(x, new Date(x.getFullYear(), 0, 1)) + 1
}
