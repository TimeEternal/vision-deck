import { useCallback, useEffect } from 'react'
import { DashboardData, DockTab } from '../types'

interface UseNightPresenceOptions {
  data: DashboardData | null
  activeTab: DockTab
  blockedByModal: boolean
  refresh: () => void
  onNotify: (msg: string) => void
}

/**
 * Manages Eye-Care Night Mode state transitions and fast 1.2s local presence
 * polling while Night Clock is displayed so waving triggers Overview immediately.
 */
export function useNightPresence({
  data,
  activeTab,
  blockedByModal,
  refresh,
  onNotify,
}: UseNightPresenceOptions) {
  const showNightClock =
    !!data?.night_mode?.active &&
    !blockedByModal &&
    activeTab !== 'immersive' &&
    activeTab !== 'x2d'

  useEffect(() => {
    if (!showNightClock) return
    const timer = setInterval(async () => {
      try {
        const r = await fetch('/api/host/presence')
        if (r.ok) {
          const p = await r.json()
          if (p.night_awake) refresh()
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1200)
    return () => clearInterval(timer)
  }, [showNightClock, refresh])

  const toggleNightMode = useCallback(async () => {
    const currentlyNight = !!data?.night_mode?.active
    const nextMode = currentlyNight ? 'off' : 'on'
    try {
      await fetch('/api/host/night-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: nextMode, ttl_min: currentlyNight ? 30 : 0 }),
      })
      onNotify(currentlyNight ? '已退出护眼模式（30 分钟内保持总览）' : '已进入夜间护眼模式')
      refresh()
    } catch {
      // ignore
    }
  }, [data?.night_mode?.active, refresh, onNotify])

  const exitNightClock = useCallback(async () => {
    try {
      await fetch('/api/host/night-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'off', ttl_min: 30 }),
      })
      refresh()
    } catch {
      // ignore
    }
  }, [refresh])

  return { showNightClock, toggleNightMode, exitNightClock }
}
