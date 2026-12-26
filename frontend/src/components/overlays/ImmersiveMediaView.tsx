import React from 'react'
import { DashboardData, EmbeddedAppTarget } from '../../types'
import { EmbyCinemaScene } from './EmbyCinemaScene'
import { NavidromeVinylScene } from './NavidromeVinylScene'

interface ImmersiveMediaViewProps {
  timeStr: string
  data: DashboardData | null
  elapsedOffsetSec: number
  onOpenApp: (target: EmbeddedAppTarget) => void
  onExit: () => void
}

/**
 * Strategy dispatcher selecting Emby Cinema Poster mode or Navidrome Vinyl Lyrics mode.
 */
export const ImmersiveMediaView: React.FC<ImmersiveMediaViewProps> = ({
  timeStr,
  data,
  elapsedOffsetSec,
  onOpenApp,
  onExit,
}) => {
  const embySession = data?.emby?.session || null
  if (embySession) {
    return (
      <EmbyCinemaScene
        timeStr={timeStr}
        data={data}
        session={embySession}
        elapsedOffsetSec={elapsedOffsetSec}
        onOpenApp={onOpenApp}
        onExit={onExit}
      />
    )
  }

  if (data?.navidrome?.playing) {
    return (
      <NavidromeVinylScene
        timeStr={timeStr}
        data={data}
        onOpenApp={onOpenApp}
        onExit={onExit}
      />
    )
  }

  return null
}
