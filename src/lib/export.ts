import { fetchAll } from './store'
import { ALL_TABLES } from './types'
import { todayISO } from './dates'

export async function exportJSON(email: string | undefined) {
  const data: Record<string, unknown[]> = {}
  for (const t of ALL_TABLES) data[t] = await fetchAll(t)
  const payload = {
    app: 'yasam-asistani',
    version: 1,
    exported_at: new Date().toISOString(),
    account: email ?? null,
    note: 'Öğün fotoğrafları meal-photos bucket içinde saklanır; burada yalnızca dosya yolları (photo_path) yer alır.',
    data,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `yasam-yedek-${todayISO()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return Object.values(data).reduce((n, rows) => n + rows.length, 0)
}
