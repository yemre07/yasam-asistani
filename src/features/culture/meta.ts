import { Atom, Coins, Cpu, Landmark, Palette, Trophy, type LucideIcon } from 'lucide-react'
import type { CultureCategory } from '../../data/generalKnowledgeTopics'

export const CATEGORY_META: Record<CultureCategory, { icon: LucideIcon; short: string }> = {
  'Yazılım & Teknoloji': { icon: Cpu, short: 'Teknoloji' },
  'Resim & Sanat': { icon: Palette, short: 'Sanat' },
  'Spor Tarihi': { icon: Trophy, short: 'Spor' },
  'Bilim & Doğa': { icon: Atom, short: 'Bilim' },
  'Günlük Hayat & Ekonomi': { icon: Coins, short: 'Ekonomi' },
  'Felsefe & Tarih': { icon: Landmark, short: 'Felsefe' },
}
