import { useEffect, useRef, useState } from 'react'
import { Check, Heart, Sunrise } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { db, useTable } from '../../lib/store'
import { Card, CardHeader, Textarea } from '../../components/ui'

type Field = 'affirmation' | 'gratitude'

export function DailyJournal() {
  return (
    <>
      <JournalBox field="affirmation" icon={<Sunrise />} title="Sabah Olumlaması" placeholder="Bugün kendime söylemek istediğim…" />
      <JournalBox field="gratitude" icon={<Heart />} title="Günün Şükrü" placeholder="Bugün şükrettiğim şeyler…" />
    </>
  )
}

function JournalBox({ field, icon, title, placeholder }: { field: Field; icon: React.ReactNode; title: string; placeholder: string }) {
  const { selectedDate } = useApp()
  const entries = useTable('daily_entries')
  const entry = entries.find((e) => e.date === selectedDate)
  const remote = entry?.[field] ?? ''

  const [value, setValue] = useState(remote)
  const [saved, setSaved] = useState(false)
  const dirty = useRef(false)
  const timer = useRef<number>()

  // Tarih değişince veya başka cihazdan güncelleme gelince (yazmıyorsak) senkronize et
  useEffect(() => {
    if (!dirty.current) setValue(remote)
  }, [remote, selectedDate])

  useEffect(() => {
    dirty.current = false
    setValue(remote)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate])

  const save = async (v: string) => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    if (v === remote) return
    await db.upsert('daily_entries', { date: selectedDate, [field]: v, updated_at: new Date().toISOString() }, 'user_id,date')
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1500)
  }

  return (
    <Card>
      <CardHeader
        icon={icon}
        title={title}
        right={saved ? <span className="flex items-center gap-1 text-xs text-ok"><Check className="size-3.5" />Kaydedildi</span> : null}
      />
      <div className="px-3 pb-3">
        <Textarea
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            dirty.current = true
            setValue(e.target.value)
            window.clearTimeout(timer.current)
            const v = e.target.value
            timer.current = window.setTimeout(() => save(v), 1200)
          }}
          onBlur={(e) => save(e.target.value)}
          className="border-transparent bg-transparent px-1.5 focus:border-transparent focus:bg-transparent"
        />
      </div>
    </Card>
  )
}
