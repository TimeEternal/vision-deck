import { useCallback, useEffect, useState } from 'react'
import { WallpaperItem } from '../types'

export function useWallpapers(intervalMin: number, onNotify?: (msg: string) => void) {
  const [items, setItems] = useState<WallpaperItem[]>([])
  const [index, setIndex] = useState(0)

  const load = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(force ? '/api/wallpapers/refresh' : '/api/wallpapers', {
          method: force ? 'POST' : 'GET',
        })
        const json = await res.json()
        if (Array.isArray(json.items) && json.items.length > 0) {
          setItems(json.items)
          if (force) {
            setIndex(0)
            onNotify?.(`已刷新 ${json.items.length} 张高清壁纸`)
          }
        }
      } catch {
        // Keep current cached wallpaper on transient error
      }
    },
    [onNotify],
  )

  useEffect(() => {
    load(false)
  }, [load])

  useEffect(() => {
    if (items.length <= 1) return
    const ms = Math.max(1, intervalMin || 30) * 60 * 1000
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), ms)
    return () => clearInterval(timer)
  }, [items.length, intervalMin])

  const next = useCallback(() => {
    if (items.length > 1) setIndex((i) => (i + 1) % items.length)
    else load(true)
  }, [items.length, load])

  return {
    current: items[index] || null,
    count: items.length,
    next,
    refresh: () => load(true),
  }
}
