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
    const controller = new AbortController()
    let inFlight = false

    const pollPresence = async () => {
      if (inFlight || controller.signal.aborted) return
      inFlight = true
      try {
        const r = await fetch('/api/host/presence', { signal: controller.signal })
        if (r.ok && !controller.signal.aborted) {
          const p = await r.json()
          if (p.night_awake) refresh()
        }
      } catch {
        // ignore aborted or transient poll errors
      } finally {
        inFlight = false
      }
    }

    const timer = setInterval(() => void pollPresence(), 1200)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [showNightClock, refresh])

  const toggleNightMode = useCallback(async () => {
    const currentlyNight = !!data?.night_mode?.active
    const nextMode = currentlyNight ? 'off' : 'on'
    try {
      const r = await fetch('/api/host/night-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: nextMode, ttl_min: currentlyNight ? 30 : 0 }),
      })
      if (!r.ok) {
        onNotify('切换夜间护眼模式失败')
        return
      }
      onNotify(currentlyNight ? '已退出护眼模式（30 分钟内保持总览）' : '已进入夜间护眼模式')
      refresh()
    } catch {
      onNotify('网络异常，夜间模式切换失败')
    }
  }, [data?.night_mode?.active, refresh, onNotify])

  const exitNightClock = useCallback(async () => {
    try {
      const r = await fetch('/api/host/night-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'off', ttl_min: 30 }),
      })
      if (r.ok) refresh()
    } catch {
      // ignore
    }
  }, [refresh])

  return { showNightClock, toggleNightMode, exitNightClock }
}
