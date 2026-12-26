import { useEffect, useState } from 'react'

/**
 * Preloads incoming wallpaper image offscreen before crossfading to prevent flashes.
 */
export function useCrossfadeWallpaper(nextUrl: string | null) {
  const [activeBgUrl, setActiveBgUrl] = useState<string | null>(null)
  const [prevBgUrl, setPrevBgUrl] = useState<string | null>(null)
  const [bgFading, setBgFading] = useState(false)

  useEffect(() => {
    if (!nextUrl || nextUrl === activeBgUrl) return
    let cancelled = false
    let fadeTimer: ReturnType<typeof setTimeout> | null = null

    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      setPrevBgUrl(activeBgUrl)
      setActiveBgUrl(nextUrl)
      setBgFading(true)
      fadeTimer = setTimeout(() => {
        if (!cancelled) {
          setBgFading(false)
          setPrevBgUrl(null)
        }
      }, 1300)
    }
    img.onerror = () => {
      if (!cancelled) setActiveBgUrl(nextUrl)
    }
    img.src = nextUrl

    return () => {
      cancelled = true
      if (fadeTimer) clearTimeout(fadeTimer)
    }
  }, [nextUrl, activeBgUrl])

  return { activeBgUrl, prevBgUrl, bgFading }
}
