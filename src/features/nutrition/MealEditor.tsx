import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { deleteMealPhoto, uploadMealPhoto } from '../../lib/photos'
import { db, getUid } from '../../lib/store'
import { toast } from '../../lib/toast'
import { Button, Field, IconButton, Input, Sheet, Spinner, Textarea } from '../../components/ui'
import { TagChips, toggleTag } from './TagChips'
import type { Meal } from '../../lib/types'

export function MealEditor({ open, meal, existingUrl, onClose }: { open: boolean; meal: Meal | null; existingUrl?: string; onClose: () => void }) {
  const { selectedDate } = useApp()
  const [name, setName] = useState(meal?.name ?? '')
  const [note, setNote] = useState(meal?.note ?? '')
  const [tags, setTags] = useState<string[]>(meal?.tags ?? [])
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | undefined>(existingUrl)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  const save = async () => {
    const uid = getUid()
    if (!uid) return
    setBusy(true)
    try {
      let photo_path = meal?.photo_path ?? null
      if (file) {
        photo_path = await uploadMealPhoto(uid, file)
        if (meal?.photo_path) deleteMealPhoto(meal.photo_path).catch(() => {})
      } else if (removePhoto && meal?.photo_path) {
        await deleteMealPhoto(meal.photo_path).catch(() => {})
        photo_path = null
      }
      const values = { name: name.trim(), note: note.trim(), tags, photo_path }
      if (meal) await db.update('meals', meal.id, values)
      else await db.insert('meals', { ...values, date: selectedDate })
      toast('Öğün kaydedildi', 'success')
      onClose()
    } catch (e) {
      toast(`Yüklenemedi: ${(e as Error).message}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const del = async () => {
    if (!meal) return
    await db.remove('meals', meal.id)
    if (meal.photo_path) deleteMealPhoto(meal.photo_path).catch(() => {})
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={meal ? 'Öğünü Düzenle' : 'Yeni Öğün'}
      footer={
        <div className="flex gap-2">
          {meal &&
            (confirmDel ? (
              <Button variant="danger" onClick={del}>
                Silmeyi onayla
              </Button>
            ) : (
              <IconButton label="Sil" onClick={() => setConfirmDel(true)} className="size-11 border border-line text-bad">
                <Trash2 />
              </IconButton>
            ))}
          <Button variant="primary" className="flex-1" onClick={save} disabled={busy || (!name.trim() && !file && !meal?.photo_path)}>
            {busy && <Spinner className="border-bg/30 border-t-bg" />}
            {busy ? 'Yükleniyor…' : 'Kaydet'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) {
              setFile(f)
              setRemovePhoto(false)
            }
            e.target.value = ''
          }}
        />
        {preview && !removePhoto ? (
          <div className="relative overflow-hidden rounded-2xl border border-line">
            <img src={preview} alt="" className="aspect-[4/3] w-full object-cover" />
            <div className="absolute top-2 right-2 flex gap-1.5">
              <button onClick={() => input.current?.click()} className="h-8 rounded-lg bg-black/60 px-3 text-xs font-medium backdrop-blur">
                Değiştir
              </button>
              <button
                aria-label="Fotoğrafı kaldır"
                onClick={() => (setFile(null), setRemovePhoto(true), setPreview(undefined))}
                className="flex size-8 items-center justify-center rounded-lg bg-black/60 backdrop-blur"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => input.current?.click()}
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#3f3f46] bg-card-2 text-ink-2 transition hover:text-ink"
          >
            <ImagePlus className="size-7" />
            <span className="text-sm font-medium">Fotoğraf çek veya seç</span>
            <span className="text-xs text-ink-3">Otomatik sıkıştırılır (800px, JPEG)</span>
          </button>
        )}

        <Field label="Öğün adı">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Tavuklu salata, Kahvaltı" />
        </Field>
        <Field label="Etiketler">
          <TagChips value={tags} onToggle={(t) => setTags((x) => toggleTag(x, t))} />
        </Field>
        <Field label="Not">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Porsiyon, his, tokluk…" />
        </Field>
      </div>
    </Sheet>
  )
}
