import { useCallback, useEffect, useState } from 'react'
import { DashboardData, SmartControl } from '../types'

export function useDashboard(onNotify: (msg: string) => void, onNeedToken: () => void) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [camTick, setCamTick] = useState(0)
  const [elapsedOffsetSec, setElapsedOffsetSec] = useState(0)

  const refresh = useCallback(async () => {
    try {
      const r = await fetch('/api/dashboard')
      if (r.ok) {
        setData(await r.json())
        setElapsedOffsetSec(0)
      }
    } catch {
      // ignore transient network errors
    }
  }, [])

  useEffect(() => {
    refresh()
    const timer = setInterval(refresh, 4000)
    return () => clearInterval(timer)
  }, [refresh])

  // Smooth 1-second local clock tick for active Emby playback progress bar
  useEffect(() => {
    const timer = setInterval(() => setElapsedOffsetSec((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  // Refresh X2D live camera snapshot every 6 seconds
  useEffect(() => {
    const timer = setInterval(() => setCamTick((n) => n + 1), 6000)
    return () => clearInterval(timer)
  }, [])

  const toggleControl = useCallback(
    async (ctrl: SmartControl) => {
      if (!data?.ha?.connected) {
        onNeedToken()
        onNotify('请先填入 HA 长期访问令牌即可点击控制家电')
        return
      }
      if (!ctrl.controllable || !ctrl.entity_id) return
      setBusyId(ctrl.id)
      try {
        let service = ctrl.active ? 'turn_off' : 'turn_on'
        if (ctrl.domain === 'media_player') service = 'media_play_pause'
        const r = await fetch('/api/ha/service', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain: ctrl.domain, service, data: { entity_id: ctrl.entity_id } }),
        })
        if (!r.ok) {
          const err = await r.json().catch(() => ({}))
          onNotify(err.detail || '控制指令失败')
        } else {
          onNotify(`${ctrl.name} 指令已发送`)
          setTimeout(refresh, 600)
        }
      } finally {
        setBusyId(null)
      }
    },
    [data?.ha?.connected, onNeedToken, onNotify, refresh],
  )

  const toggleX2DLight = useCallback(async () => {
    const lightId = data?.ha?.x2d?.light_entity_id
    if (!data?.ha?.connected || !data.ha.x2d || !lightId) return
    await fetch('/api/ha/service', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: 'light',
        service: data.ha.x2d.chamber_light ? 'turn_off' : 'turn_on',
        data: { entity_id: lightId },
      }),
    })
    setTimeout(refresh, 500)
  }, [data, refresh])

  return { data, busyId, camTick, elapsedOffsetSec, refresh, toggleControl, toggleX2DLight }
}
