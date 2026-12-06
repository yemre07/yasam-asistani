import { useEffect, useState } from 'react'
import { Download, LogOut, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { exportJSON } from '../lib/export'
import { refreshAll, resetStore } from '../lib/store'
import { toast } from '../lib/toast'
import { Button, Sheet, Spinner } from './ui'

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [email, setEmail] = useState<string>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email))
  }, [open])

  const doExport = async () => {
    setBusy(true)
    try {
      const n = await exportJSON(email)
      toast(`Yedek indirildi (${n} kayıt)`, 'success')
    } catch (e) {
      toast(`Yedek alınamadı: ${(e as Error).message}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const logout = async () => {
    await supabase.auth.signOut()
    resetStore()
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Ayarlar">
      <div className="space-y-5">
        <div className="rounded-2xl border border-line bg-card-2 px-4 py-3">
          <div className="text-xs text-ink-3">Hesap</div>
          <div className="truncate text-sm font-medium">{email ?? '…'}</div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-ok">
            <span className="size-1.5 rounded-full bg-ok" /> Bulut senkronizasyonu aktif
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-ink-2">Veri Güvenliği</p>
          <Button variant="primary" className="w-full" onClick={doExport} disabled={busy}>
            {busy ? <Spinner className="border-bg/30 border-t-bg" /> : <Download />}
            Tüm Veriyi JSON Olarak Yedekle
          </Button>
          <p className="text-xs text-ink-3">
            Tüm tablolar tek bir .json dosyası olarak indirilir. Fotoğraflar bulut deposunda kalır.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => refreshAll().then(() => toast('Veriler yenilendi', 'success'))}>
            <RefreshCw />
            Yenile
          </Button>
          <Button variant="danger" onClick={logout}>
            <LogOut />
            Çıkış Yap
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
