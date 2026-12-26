import { useCallback, useEffect, useRef, useState } from 'react'
import { WallpaperItem } from '../types'

const SYNC_LIST_MS = 2 * 60 * 60 * 1000 // Re-sync fresh daily Bing/Spotlight list every 2 hours

export function useWallpapers(intervalMin: number, onNotify?: (msg: string) => void) {
  const [items, setItems] = useState<WallpaperItem[]>([])
  const [index, setIndex] = useState(0)
  const firstIdRef = useRef<string | null>(null)

  const load = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(force ? '/api/wallpapers/refresh' : '/api/wallpapers', {
          method: force ? 'POST' : 'GET',
        })
        const json = await res.json()
        if (Array.isArray(json.items) && json.items.length > 0) {
          const incoming: WallpaperItem[] = json.items
          const newTopId = incoming[0]?.id || null
          const hasBrandNew = firstIdRef.current !== null && newTopId !== firstIdRef.current
          firstIdRef.current = newTopId
          setItems(incoming)
          if (force) {
            setIndex(0)
            onNotify?.(`已刷新 ${incoming.length} 张高清壁纸`)
          } else if (hasBrandNew) {
            // New daily wallpaper arrived: showcase the newest wallpaper smoothly
            setIndex(0)
          } else {
            setIndex((prev) => (prev >= incoming.length ? 0 : prev))
          }
        }
      } catch {
        // Keep current cached wallpaper on transient error
      }
    },
    [onNotify],
  )

  // Initial load + periodic background sync so 24/7 Kiosk always gets fresh daily wallpapers
  useEffect(() => {
    load(false)
    const syncTimer = setInterval(() => load(false), SYNC_LIST_MS)
    return () => clearInterval(syncTimer)
  }, [load])

  // Auto-rotate wallpaper at user-configured interval
  useEffect(() => {
    if (items.length <= 1) return
    const ms = Math.max(1, intervalMin || 10) * 60 * 1000
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), ms)
    return () => clearInterval(timer)
  }, [items.length, intervalMin])

  // Preload upcoming wallpaper for zero-flicker crossfade
  useEffect(() => {
    if (items.length <= 1) return
    const upcoming = items[(index + 1) % items.length]
    if (!upcoming?.url) return
    const img = new Image()
    img.src = upcoming.url
  }, [items, index])

  const next = useCallback(() => {
    if (items.length > 1) {
      const nextIdx = (index + 1) % items.length
      setIndex(nextIdx)
      const target = items[nextIdx]
      if (target) {
        onNotify?.(`${target.source} · ${target.title || target.location}`)
      }
    } else {
      load(true)
    }
  }, [items, index, load, onNotify])

  return {
    current: items[index] || null,
    count: items.length,
    next,
    refresh: () => load(true),
  }
}
