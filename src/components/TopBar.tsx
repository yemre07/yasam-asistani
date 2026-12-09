import { useState } from 'react'
import { Bell, History, Settings, Undo2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { fmtLong, fmtWeekRange } from '../lib/dates'
import { IconButton } from './ui'
import { ArchiveSheet } from './ArchiveSheet'
import { SettingsSheet } from './SettingsSheet'
import { RemindersSheet } from '../features/reminders/RemindersSheet'

export function TopBar({ title }: { title: string }) {
  const { selectedDate, isArchive, backToActiveWeek, today } = useApp()
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [remindersOpen, setRemindersOpen] = useState(false)

  return (
    <>
      <header className="flex items-start justify-between gap-3 pt-5 pb-4">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-ink-3">
            {selectedDate === today ? 'Bugün · ' : ''}
            {fmtLong(selectedDate)}
          </p>
          <h1 className="mt-0.5 text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
        </div>
        <div className="flex items-center gap-1 pt-1">
          <button
            onClick={() => setArchiveOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-card px-3 text-[13px] font-medium text-ink-2 transition hover:text-ink active:scale-95"
          >
            <History className="size-4" />
            Arşiv
          </button>
          <IconButton label="Hatırlatıcılar" onClick={() => setRemindersOpen(true)}>
            <Bell />
          </IconButton>
          <IconButton label="Ayarlar" onClick={() => setSettingsOpen(true)}>
            <Settings />
          </IconButton>
        </div>
      </header>

      {isArchive && (
        <div className="anim-fade mb-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-card-2 py-2 pr-2 pl-3.5">
          <div className="min-w-0 text-[13px]">
            <span className="text-ink-3">Arşiv · </span>
            <span className="font-medium text-ink">{fmtWeekRange(selectedDate)}</span>
          </div>
          <button
            onClick={backToActiveWeek}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-[13px] font-semibold text-bg active:scale-95"
          >
            <Undo2 className="size-3.5" />
            Aktif Haftaya Dön
          </button>
        </div>
      )}

      <ArchiveSheet open={archiveOpen} onClose={() => setArchiveOpen(false)} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <RemindersSheet open={remindersOpen} onClose={() => setRemindersOpen(false)} />
    </>
  )
}
