import { useCallback, useEffect, useMemo, useRef } from 'react'
import { DashboardData, DockTab } from '../types'

interface UseImmersiveMediaOptions {
  data: DashboardData | null
  activeTab: DockTab
  blockedByModal: boolean
  setActiveTab: (tab: DockTab) => void
}

/**
 * Coordinates automatic full-screen immersive media takeover on new playback,
 * per-item manual dismiss memory, and automatic return when playback stops.
 */
export function useImmersiveMedia({
  data,
  activeTab,
  blockedByModal,
  setActiveTab,
}: UseImmersiveMediaOptions) {
  const dismissedMediaKeyRef = useRef<string | null>(null)
  const prevMediaKeyRef = useRef<string | null>(null)

  const currentMediaKey = useMemo(() => {
    if (data?.emby?.session?.id) return `emby:${data.emby.session.id}`
    if (data?.navidrome?.playing) return `navi:${data.navidrome.id || data.navidrome.title || 'active'}`
    return null
  }, [data?.emby?.session?.id, data?.navidrome?.playing, data?.navidrome?.id, data?.navidrome?.title])

  useEffect(() => {
    const prevKey = prevMediaKeyRef.current
    prevMediaKeyRef.current = currentMediaKey

    if (!currentMediaKey) {
      dismissedMediaKeyRef.current = null
      if (activeTab === 'immersive') setActiveTab('overview')
      return
    }

    const autoEnabled = data?.prefs?.auto_immersive_media !== false
    const isNewPlayback = currentMediaKey !== prevKey
    if (
      autoEnabled &&
      isNewPlayback &&
      dismissedMediaKeyRef.current !== currentMediaKey &&
      !blockedByModal &&
      activeTab === 'overview'
    ) {
      setActiveTab('immersive')
    }
  }, [currentMediaKey, data?.prefs?.auto_immersive_media, activeTab, blockedByModal, setActiveTab])

  const enterImmersive = useCallback(() => {
    dismissedMediaKeyRef.current = null
    setActiveTab('immersive')
  }, [setActiveTab])

  const exitImmersive = useCallback(() => {
    dismissedMediaKeyRef.current = currentMediaKey
    setActiveTab('overview')
  }, [currentMediaKey, setActiveTab])

  return {
    mediaPlaying: !!currentMediaKey,
    enterImmersive,
    exitImmersive,
  }
}
