import { useCallback, useMemo, useState } from 'react'
import { DashboardData, DockTab, EmbeddedAppTarget, VisionEvent } from '../types'

interface UseEventAlertsOptions {
  data: DashboardData | null
  setActiveTab: (tab: DockTab) => void
  setEmbeddedApp: (target: EmbeddedAppTarget | null) => void
}

/**
 * Manages visible Dynamic Island event alerts, server-side dismissal, and quick actions.
 */
export function useEventAlerts({ data, setActiveTab, setEmbeddedApp }: UseEventAlertsOptions) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set())

  const visibleEvents = useMemo(
    () => (data?.events || []).filter((e) => !dismissedIds.has(e.id)),
    [data?.events, dismissedIds],
  )

  const dismissEvent = useCallback(async (id: string) => {
    setDismissedIds((prev) => new Set(prev).add(id))
    try {
      await fetch(`/api/events/dismiss/${encodeURIComponent(id)}`, { method: 'POST' })
    } catch {
      // ignore
    }
  }, [])

  const handleEventAction = useCallback(
    (ev: VisionEvent) => {
      dismissEvent(ev.id)
      if (ev.action === 'open_x2d') {
        setActiveTab('x2d')
      } else if (ev.action === 'open_emby') {
        setEmbeddedApp({
          title: 'Emby 影音库',
          url: data?.links?.emby || 'http://192.168.1.100:7003',
        })
      }
    },
    [dismissEvent, data?.links?.emby, setActiveTab, setEmbeddedApp],
  )

  return { visibleEvents, dismissEvent, handleEventAction }
}
