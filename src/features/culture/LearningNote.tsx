import { useEffect, useRef, useState } from 'react'
import { BookCheck, Check, PenLine, Undo2 } from 'lucide-react'
import { celebrate, haptic } from '../../lib/delight'
import { db } from '../../lib/store'
import { toast } from '../../lib/toast'
import { Button, Card, CardHeader, Textarea } from '../../components/ui'
import type { CultureLog } from '../../lib/types'

export function LearningNote({ log }: { log: CultureLog }) {
  const [value, setValue] = useState(log.note)
  const [saved, setSaved] = useState(false)
  const dirty = useRef(false)
  const timer = useRef<number>()
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!dirty.current) setValue(log.note)
  }, [log.note])

  const save = async (v: string) => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    if (v === log.note) return
    await db.update('daily_culture_logs', log.id, { note: v, updated_at: new Date().toISOString() })
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1500)
  }

  const toggleLearned = async () => {
    await save(value)
    const learned = !log.learned
    if (learned) {
      celebrate(btn.current, 30)
      toast(value.trim() ? 'Öğrenildi! Bilgi hazinene eklendi.' : 'Öğrenildi! İstersen birkaç cümle not da bırak.', 'success')
    } else haptic()
    await db.update('daily_culture_logs', log.id, {
      learned,
      learned_at: learned ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
  }

  return (
    <Card>
      <CardHeader
        icon={<PenLine />}
        title="Bugün Ne Öğrendim?"
        right={saved ? <span className="flex items-center gap-1 text-xs text-ok"><Check className="size-3.5" />Kaydedildi</span> : null}
      />
      <div className="px-3">
        <Textarea
          value={value}
          placeholder="Araştırdıklarından aklında kalan en ilginç 2-3 şeyi yaz…"
          onChange={(e) => {
            dirty.current = true
            const v = e.target.value
            setValue(v)
            window.clearTimeout(timer.current)
            timer.current = window.setTimeout(() => save(v), 1200)
          }}
          onBlur={(e) => save(e.target.value)}
          className="min-h-[110px]"
        />
      </div>
      <div className="p-3">
        {log.learned ? (
          <div className="flex items-center gap-2">
            <div className="anim-badge flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-ok/30 bg-ok/10 text-sm font-semibold text-ok">
              <BookCheck className="size-4" />
              Öğrenildi
            </div>
            <Button variant="ghost" onClick={toggleLearned} title="İşareti kaldır">
              <Undo2 />
              Geri al
            </Button>
          </div>
        ) : (
          <Button ref={btn} variant="primary" className="w-full" onClick={toggleLearned}>
            <BookCheck />
            Öğrenildi Olarak İşaretle
          </Button>
        )}
      </div>
    </Card>
  )
}
