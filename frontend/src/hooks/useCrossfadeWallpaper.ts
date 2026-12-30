import { useEffect, useRef, useState } from 'react'

const CROSSFADE_DURATION_MS = 1300

/**
 * Preloads incoming wallpaper image offscreen before crossfading to prevent flashes.
 */
export function useCrossfadeWallpaper(nextUrl: string | null) {
  const [activeBgUrl, setActiveBgUrl] = useState<string | null>(null)
  const [prevBgUrl, setPrevBgUrl] = useState<string | null>(null)
  const [shade, setShade] = useState(0.38)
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
      // Sample once per loaded wallpaper. Cross-origin assets use a neutral tint.
      let brightness = 0.5
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 12
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, 12, 12)
          const pixels = ctx.getImageData(0, 0, 12, 12).data
          let total = 0
          for (let i = 0; i < pixels.length; i += 4) {
            total += 0.213 * pixels[i] + 0.715 * pixels[i + 1] + 0.072 * pixels[i + 2]
          }
          brightness = total / (144 * 255)
        }
      } catch {
        // Canvas pixel access may be restricted by the image origin.
      }
      setShade(0.15 + brightness * 0.48)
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

  return { activeBgUrl, prevBgUrl, bgFading, shade }
}
