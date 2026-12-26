import { useEffect, useMemo, useState } from 'react'

export interface LyricLine {
  start_ms: number | null
  text: string
}

export interface LyricsPayload {
  synced: boolean
  lines: LyricLine[]
}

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
  const [lyrics, setLyrics] = useState<LyricsPayload>({ synced: false, lines: [] })
  const [loading, setLoading] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)

  useEffect(() => {
    if (!enabled || !songId) {
      setLyrics({ synced: false, lines: [] })
      return
    }
    let cancelled = false
    setLoading(true)
    setElapsedSec(Math.max(0, minutesAgo * 60))

    fetch(`/api/media/navidrome-lyrics/${encodeURIComponent(songId)}`)
      .then((r) => (r.ok ? r.json() : { synced: false, lines: [] }))
      .then((d: LyricsPayload) => {
        if (!cancelled) setLyrics(d)
      })
      .catch(() => {
        if (!cancelled) setLyrics({ synced: false, lines: [] })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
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
