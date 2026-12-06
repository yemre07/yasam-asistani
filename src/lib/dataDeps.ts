import type { Tab } from '../context/AppContext'
import type { TableName } from './types'

/** Her sekmenin ekrana çizilmek için ihtiyaç duyduğu tablolar */
export const TAB_TABLES: Record<Tab, readonly TableName[]> = {
  // Günlük kartlar + Günün Ritmi + Haftalık Karne
  today: ['daily_entries', 'scratch_notes', 'habits', 'habit_logs', 'habit_resets', 'meals', 'workout_sessions', 'body_weights'],
  routine: ['habits', 'habit_logs', 'habit_resets'],
  workout: ['body_weights', 'workout_templates', 'template_exercises', 'workout_sessions', 'session_exercises'],
  nutrition: ['meals'],
  culture: ['daily_culture_logs'],
}

/** Arşiv sayfasındaki haftalık kayıt sayıları için */
export const ARCHIVE_TABLES: readonly TableName[] = [
  'daily_entries', 'scratch_notes', 'workout_sessions', 'meals', 'habit_logs', 'daily_culture_logs',
]
