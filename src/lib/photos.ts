import { supabase } from './supabase'
import { compressImage } from './image'

export const BUCKET = 'meal-photos'

const cache = new Map<string, { url: string; exp: number }>()
const TTL = 60 * 60 // 1 saat

export async function uploadMealPhoto(uid: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const path = `${uid}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw error
  return path
}

export async function deleteMealPhoto(path: string) {
  cache.delete(path)
  await supabase.storage.from(BUCKET).remove([path])
}

/** Toplu imzalı URL üretimi + önbellek */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now() / 1000
  const out: Record<string, string> = {}
  const missing: string[] = []
  for (const p of paths) {
    const c = cache.get(p)
    if (c && c.exp - 60 > now) out[p] = c.url
    else missing.push(p)
  }
  if (missing.length) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(missing, TTL)
    for (const d of data ?? []) {
      if (d.signedUrl && d.path) {
        cache.set(d.path, { url: d.signedUrl, exp: now + TTL })
        out[d.path] = d.signedUrl
      }
    }
  }
  return out
}
