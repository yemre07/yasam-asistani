import { useEffect, useMemo, useState } from 'react'
import { Dumbbell, Settings2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { useTable } from '../../lib/store'
import { Button, Card, Chip, Empty } from '../../components/ui'
import { WeekStrip } from '../../components/WeekStrip'
import { WeightCard } from './WeightCard'
import { SessionLogger } from './SessionLogger'
import { ProgressionMatrix } from './ProgressionMatrix'
import { TemplateManager } from './TemplateManager'

export function WorkoutTab() {
  const { selectedDate } = useApp()
  const templates = useTable('workout_templates')
  const sessions = useTable('workout_sessions')
  const [manage, setManage] = useState(false)

  const sorted = useMemo(
    () => [...templates].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)),
    [templates],
  )
  const [tplId, setTplId] = useState<string | null>(() => localStorage.getItem('tpl'))

  // Seçili günde antrenman varsa onun şablonunu otomatik seç
  useEffect(() => {
    const s = sessions.find((x) => x.date === selectedDate)
    if (s) setTplId(s.template_id)
  }, [selectedDate]) // eslint-disable-line react-hooks/exhaustive-deps

  const tpl = sorted.find((t) => t.id === tplId) ?? sorted[0]
  const pick = (id: string) => {
    setTplId(id)
    localStorage.setItem('tpl', id)
  }

  const marks = useMemo(() => new Set(sessions.map((s) => s.date)), [sessions])
  const doneOnDay = useMemo(() => new Set(sessions.filter((s) => s.date === selectedDate).map((s) => s.template_id)), [sessions, selectedDate])

  return (
    <div className="space-y-3">
      <WeekStrip marks={marks} />
      <WeightCard />

      <div className="flex items-center gap-2 pt-1">
        <div className="scrollbar-none -mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1 py-0.5">
          {sorted.map((t) => (
            <Chip key={t.id} active={t.id === tpl?.id} onClick={() => pick(t.id)}>
              {doneOnDay.has(t.id) && <span className="size-1.5 rounded-full bg-ok" />}
              {t.name}
            </Chip>
          ))}
        </div>
        <Button size="sm" variant="ghost" onClick={() => setManage(true)}>
          <Settings2 />
          Şablonlar
        </Button>
      </div>

      {tpl ? (
        <>
          <SessionLogger key={`${tpl.id}-${selectedDate}`} template={tpl} />
          <ProgressionMatrix template={tpl} />
        </>
      ) : (
        <Card>
          <Empty icon={<Dumbbell />} text="Henüz antrenman şablonu yok.">
            <Button size="sm" onClick={() => setManage(true)}>
              Şablon oluştur
            </Button>
          </Empty>
        </Card>
      )}

      <TemplateManager open={manage} onClose={() => setManage(false)} />
    </div>
  )
}
