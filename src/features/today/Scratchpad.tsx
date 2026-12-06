import { useState, type FormEvent } from 'react'
import { Check, NotebookPen, Plus, Sparkles, Trash2 } from 'lucide-react'
import { celebrate, haptic } from '../../lib/delight'
import { useApp } from '../../context/AppContext'
import { db, useTable } from '../../lib/store'
import { Card, CardHeader, IconButton, cx } from '../../components/ui'

export function Scratchpad() {
  const { selectedDate } = useApp()
  const all = useTable('scratch_notes')
  const [text, setText] = useState('')

  const notes = all
    .filter((n) => n.date === selectedDate)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.created_at.localeCompare(b.created_at))
  const open = notes.filter((n) => !n.done).length

  const add = async (e: FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    setText('')
    await db.insert('scratch_notes', { date: selectedDate, text: t, done: false })
  }

  return (
    <Card>
      <CardHeader icon={<NotebookPen />} title="Hızlı Notlar" right={notes.length > 0 && <span className="text-xs text-ink-3 tabular-nums">{open} açık</span>} />
      <form onSubmit={add} className="flex items-center gap-2 px-3 pb-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Aklına geleni yaz, Enter'a bas…"
          className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-card-2 px-3 text-[15px] outline-none placeholder:text-ink-3 focus:border-[#4a4a52]"
        />
        <IconButton label="Ekle" type="submit" disabled={!text.trim()} className="border border-line bg-card-2">
          <Plus />
        </IconButton>
      </form>
      <ul className="px-1.5 pb-2">
        {notes.map((n) => (
          <li key={n.id} className="group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-card-2">
            <button
              onClick={(e) => {
                haptic()
                if (!n.done && open === 1) celebrate(e.currentTarget, 16)
                db.update('scratch_notes', n.id, { done: !n.done })
              }}
              aria-label={n.done ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak işaretle'}
              className={cx(
                'flex size-[22px] shrink-0 items-center justify-center rounded-md border transition',
                n.done ? 'border-ok bg-ok text-bg' : 'border-[#3f3f46] hover:border-ink-2',
              )}
            >
              {n.done && <Check className="anim-pop size-3.5" strokeWidth={3} />}
            </button>
            <span className={cx('min-w-0 flex-1 text-[15px] break-words', n.done && 'text-ink-3 line-through')}>{n.text}</span>
            <IconButton label="Sil" onClick={() => db.remove('scratch_notes', n.id)} className="size-8 opacity-60 group-hover:opacity-100">
              <Trash2 />
            </IconButton>
          </li>
        ))}
        {notes.length === 0 && <li className="px-3 py-2 text-[13px] text-ink-3">Zihnin sakin. Aklına bir şey gelirse buraya bırak.</li>}
        {notes.length > 0 && open === 0 && (
          <li className="anim-badge flex items-center gap-1.5 px-3 pt-1 pb-1.5 text-[13px] text-ok">
            <Sparkles className="size-3.5" />
            Hepsi tamam, eline sağlık.
          </li>
        )}
      </ul>
    </Card>
  )
}
