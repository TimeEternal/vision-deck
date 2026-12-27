import { useEffect, useRef, useState } from 'react'

const CROSSFADE_DURATION_MS = 1300

/**
 * Preloads incoming wallpaper image offscreen before crossfading to prevent flashes.
 */
export function useCrossfadeWallpaper(nextUrl: string | null) {
  const [activeBgUrl, setActiveBgUrl] = useState<string | null>(null)
  const [prevBgUrl, setPrevBgUrl] = useState<string | null>(null)
  const [bgFading, setBgFading] = useState(false)

  const activeBgRef = useRef<string | null>(null)
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current)
        fadeTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!nextUrl || nextUrl === activeBgRef.current) return
    let cancelled = false

    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current)
      }
      const previous = activeBgRef.current
      activeBgRef.current = nextUrl
      setPrevBgUrl(previous)
      setActiveBgUrl(nextUrl)
      setBgFading(true)
      fadeTimerRef.current = setTimeout(() => {
        fadeTimerRef.current = null
        setBgFading(false)
        setPrevBgUrl(null)
      }, CROSSFADE_DURATION_MS)
    }
    img.onerror = () => {
      if (cancelled) return
      activeBgRef.current = nextUrl
      setActiveBgUrl(nextUrl)
    }
    img.src = nextUrl

    return () => {
      cancelled = true
      img.onload = null
      img.onerror = null
    }
  }, [nextUrl])

  return { activeBgUrl, prevBgUrl, bgFading }
}
