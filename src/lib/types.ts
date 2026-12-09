export type ISODate = string // YYYY-MM-DD

export interface DailyEntry { id: string; user_id: string; date: ISODate; affirmation: string; gratitude: string; updated_at: string }
export interface ScratchNote { id: string; user_id: string; date: ISODate; text: string; done: boolean; created_at: string }
export interface Habit {
  id: string; user_id: string; name: string; kind: 'streak' | 'weekly'
  weekly_target: number; streak_start: ISODate; sort_order: number; archived: boolean; created_at: string
}
export interface HabitLog { id: string; user_id: string; habit_id: string; date: ISODate; created_at: string }
export interface HabitReset { id: string; user_id: string; habit_id: string; date: ISODate; days: number; note: string; created_at: string }
export interface BodyWeight { id: string; user_id: string; date: ISODate; weight_kg: number; created_at: string }
export interface WorkoutTemplate { id: string; user_id: string; name: string; sort_order: number; created_at: string }
export interface TemplateExercise {
  id: string; user_id: string; template_id: string; name: string
  target_sets: number; target_reps: string; form_note: string; sort_order: number; created_at: string
}
export interface WorkoutSession { id: string; user_id: string; template_id: string; date: ISODate; note: string; created_at: string }
export interface SessionExercise {
  id: string; user_id: string; session_id: string; exercise_id: string; weight_kg: number; reps: number[]; created_at: string
}
export const MEAL_TAGS = ['Yüksek Protein', 'Temiz Öğün', 'Kaçamak'] as const
export type MealTag = (typeof MEAL_TAGS)[number]
export interface Meal {
  id: string; user_id: string; date: ISODate; name: string; note: string
  photo_path: string | null; tags: string[]; created_at: string
}

export interface CultureLog {
  id: string; user_id: string; date: ISODate; topic_id: string; topic_title: string; topic_category: string
  scratched: boolean; scratched_at: string | null; note: string; learned: boolean; learned_at: string | null
  created_at: string; updated_at: string
}

/** Saatli hatırlatıcı. days: 0 = Pazartesi … 6 = Pazar */
export interface Reminder {
  id: string; user_id: string; title: string; remind_at: string; days: number[]
  enabled: boolean; timezone: string; last_sent_on: ISODate | null; created_at: string; updated_at: string
}

export interface TableMap {
  daily_entries: DailyEntry
  scratch_notes: ScratchNote
  habits: Habit
  habit_logs: HabitLog
  habit_resets: HabitReset
  body_weights: BodyWeight
  workout_templates: WorkoutTemplate
  template_exercises: TemplateExercise
  workout_sessions: WorkoutSession
  session_exercises: SessionExercise
  meals: Meal
  daily_culture_logs: CultureLog
  reminders: Reminder
}
export type TableName = keyof TableMap
export const ALL_TABLES: TableName[] = [
  'daily_entries', 'scratch_notes', 'habits', 'habit_logs', 'habit_resets', 'body_weights',
  'workout_templates', 'template_exercises', 'workout_sessions', 'session_exercises',
  'meals', 'daily_culture_logs', 'reminders',
]
