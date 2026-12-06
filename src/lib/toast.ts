import { useSyncExternalStore } from 'react'

export type ToastKind = 'info' | 'success' | 'error'
export interface ToastItem { id: number; text: string; kind: ToastKind }

let items: ToastItem[] = []
let seq = 0
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())

export function toast(text: string, kind: ToastKind = 'info') {
  const id = ++seq
  items = [...items, { id, text, kind }]
  emit()
  setTimeout(() => {
    items = items.filter((t) => t.id !== id)
    emit()
  }, kind === 'error' ? 4500 : 2400)
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => items,
  )
}
