import { useCallback, useMemo, useState } from 'react'
import { DashboardData, DockTab, EmbeddedAppTarget, VisionEvent } from '../types'
import { buildEmbeddedAppTarget } from '../utils/format'

const MAX_DISMISSED_HISTORY = 50

interface UseEventAlertsOptions {
  data: DashboardData | null
  setActiveTab: (tab: DockTab) => void
  setEmbeddedApp: (target: EmbeddedAppTarget | null) => void
}

/**
 * Manages visible Dynamic Island event alerts, server-side dismissal, and quick actions.
 */
export function useEventAlerts({ data, setActiveTab, setEmbeddedApp }: UseEventAlertsOptions) {
  const [dismissedIds, setDismissedIds] = useState<string[]>([])

  const dismissedSet = useMemo(() => new Set(dismissedIds), [dismissedIds])

  const visibleEvents = useMemo(
    () => (data?.events || []).filter((e) => !dismissedSet.has(e.id)),
    [data?.events, dismissedSet],
  )

  const dismissEvent = useCallback(async (id: string) => {
    setDismissedIds((prev) => {
      if (prev.includes(id)) return prev
      const next = [...prev, id]
      return next.length > MAX_DISMISSED_HISTORY ? next.slice(-MAX_DISMISSED_HISTORY) : next
    })
    try {
      await fetch(`/api/events/dismiss/${encodeURIComponent(id)}`, { method: 'POST' })
    } catch {
      // ignore
    }
  }, [])

  const handleEventAction = useCallback(
    (ev: VisionEvent) => {
      void dismissEvent(ev.id)
      if (ev.action === 'open_x2d') {
        setActiveTab('x2d')
      } else if (ev.action === 'open_emby') {
        setEmbeddedApp(buildEmbeddedAppTarget('emby', data?.links))
      }
    },
    [dismissEvent, data?.links, setActiveTab, setEmbeddedApp],
  )

  return { visibleEvents, dismissEvent, handleEventAction }
}
