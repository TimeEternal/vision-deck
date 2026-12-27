import { useCallback, useEffect, useRef, useState } from 'react'
import { DashboardData, SmartControl } from '../types'

export function useDashboard(onNotify: (msg: string) => void, onNeedToken: () => void) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [camTick, setCamTick] = useState(0)
  const [elapsedOffsetSec, setElapsedOffsetSec] = useState(0)

  const abortRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef(0)
  const pendingTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  const refresh = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const seq = ++requestSeqRef.current
    try {
      const r = await fetch('/api/dashboard', { signal: controller.signal })
      if (r.ok && seq === requestSeqRef.current) {
        setData(await r.json())
        setElapsedOffsetSec(0)
      }
    } catch {
      // ignore aborted or transient network errors
    }
  }, [])

  const scheduleRefresh = useCallback(
    (delayMs: number) => {
      const handle = setTimeout(() => {
        pendingTimersRef.current.delete(handle)
        void refresh()
      }, delayMs)
      pendingTimersRef.current.add(handle)
    },
    [refresh],
  )

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), 4000)
    const timers = pendingTimersRef.current
    return () => {
      clearInterval(timer)
      abortRef.current?.abort()
      timers.forEach((t) => clearTimeout(t))
      timers.clear()
    }
  }, [refresh])

  // Smooth 1-second local clock tick only while Emby is actively playing (avoids idle re-renders)
  const embyActivePlaying = Boolean(data?.emby?.session && !data.emby.session.paused)
  useEffect(() => {
    if (!embyActivePlaying) return
    const timer = setInterval(() => setElapsedOffsetSec((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [embyActivePlaying])

  // Refresh X2D live camera snapshot every 6 seconds
  useEffect(() => {
    const timer = setInterval(() => setCamTick((n) => n + 1), 6000)
    return () => clearInterval(timer)
  }, [])

  const haConnected = Boolean(data?.ha?.connected)
  const x2dLightId = data?.ha?.x2d?.light_entity_id
  const x2dLightOn = Boolean(data?.ha?.x2d?.chamber_light)

  const toggleControl = useCallback(
    async (ctrl: SmartControl) => {
      if (!haConnected) {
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
          scheduleRefresh(600)
        }
      } catch {
        onNotify('网络异常，控制指令发送失败')
      } finally {
        setBusyId(null)
      }
    },
    [haConnected, onNeedToken, onNotify, scheduleRefresh],
  )

  const toggleX2DLight = useCallback(async () => {
    if (!haConnected || !x2dLightId) return
    try {
      const r = await fetch('/api/ha/service', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: 'light',
          service: x2dLightOn ? 'turn_off' : 'turn_on',
          data: { entity_id: x2dLightId },
        }),
      })
      if (!r.ok) {
        const err = await r.json().catch(() => ({}))
        onNotify(err.detail || '仓灯控制失败')
      } else {
        scheduleRefresh(500)
      }
    } catch {
      onNotify('网络异常，仓灯控制失败')
    }
  }, [haConnected, x2dLightId, x2dLightOn, onNotify, scheduleRefresh])

  return { data, busyId, camTick, elapsedOffsetSec, refresh, toggleControl, toggleX2DLight }
}
