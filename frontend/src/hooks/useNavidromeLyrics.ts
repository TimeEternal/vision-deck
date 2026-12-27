import { useEffect, useMemo, useRef, useState } from 'react'

export interface LyricLine {
  start_ms: number | null
  text: string
}

export interface LyricsPayload {
  synced: boolean
  lines: LyricLine[]
}

const EMPTY_LYRICS: LyricsPayload = { synced: false, lines: [] }

/**
 * Fetches OpenSubsonic structured lyrics for a Navidrome track and tracks
 * smooth local playback seconds to compute the currently active LRC line.
 */
export function useNavidromeLyrics(
  enabled: boolean,
  songId: string,
  minutesAgo: number,
  durationSec: number,
) {
  const [lyrics, setLyrics] = useState<LyricsPayload>(EMPTY_LYRICS)
  const [loading, setLoading] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const minutesAgoRef = useRef(minutesAgo)
  minutesAgoRef.current = minutesAgo

  useEffect(() => {
    if (!enabled || !songId) {
      setLyrics(EMPTY_LYRICS)
      setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)
    setElapsedSec(Math.max(0, minutesAgoRef.current * 60))

    fetch(`/api/media/navidrome-lyrics/${encodeURIComponent(songId)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : EMPTY_LYRICS))
      .then((d: Partial<LyricsPayload>) => {
        if (!controller.signal.aborted) {
          setLyrics({
            synced: Boolean(d?.synced),
            lines: Array.isArray(d?.lines) ? d.lines : [],
          })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLyrics(EMPTY_LYRICS)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => {
      controller.abort()
    }
  }, [enabled, songId])

  useEffect(() => {
    if (!enabled) return
    const timer = setInterval(() => {
      setElapsedSec((s) => (durationSec > 0 ? Math.min(durationSec, s + 1) : s + 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [enabled, songId, durationSec])

  const activeIndex = useMemo(() => {
    if (!lyrics.synced || !lyrics.lines.length) return -1
    const curMs = elapsedSec * 1000
    let idx = 0
    for (let i = 0; i < lyrics.lines.length; i++) {
      const start = lyrics.lines[i].start_ms
      if (start != null && start <= curMs) idx = i
      else if (start != null && start > curMs) break
    }
    return idx
  }, [lyrics, elapsedSec])

  return { lyrics, loading, elapsedSec, activeIndex }
}
