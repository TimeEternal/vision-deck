import React from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { DashboardData, WallpaperItem } from '../../types'
import { WEATHER_CN } from '../../utils/format'
import { RollingClock } from '../common/RollingClock'

interface WallpaperCinemaViewProps {
  timeStr: string
  dateStr: string
  data: DashboardData | null
  currentWallpaper: WallpaperItem | null
  onNextWallpaper: () => void
  onExit: () => void
}

export const WallpaperCinemaView: React.FC<WallpaperCinemaViewProps> = ({
  timeStr,
  dateStr,
  data,
  currentWallpaper,
  onNextWallpaper,
  onExit,
}) => {
  const weather = data?.ha?.weather
  const env = data?.ha?.environment

  return (
    <div
      onClick={onExit}
      className="relative z-10 w-full h-full flex flex-col justify-between p-12 cursor-pointer"
    >
      <div className="text-shadow-hero">
        <RollingClock timeStr={timeStr} className="text-[7rem]" colonClassName="opacity-80 mx-1" />
        <div className="mt-3 text-xl font-light text-white/85 flex items-center gap-3">
          <span>{dateStr}</span>
          {weather?.temperature != null && (
            <>
              <span className="opacity-40">·</span>
              <span>
                {weather.temperature}°C {WEATHER_CN[weather.condition] || weather.condition}
              </span>
            </>
          )}
          {env?.living_temp != null && (
            <>
              <span className="opacity-40">·</span>
              <span>
                室内 {env.living_temp}°C / {env.living_hum ?? '--'}%
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-end justify-between">
        <div className="vision-glass-subtle px-4 py-2 rounded-full text-xs text-white/75">
          点击屏幕任意位置返回战情总览 · 点击右下角切换下一张壁纸
        </div>
        {currentWallpaper && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onNextWallpaper()
            }}
            className="vision-glass-subtle px-4 py-2 rounded-full text-xs text-white/85 flex items-center gap-2 hover:bg-white/15 transition text-left"
          >
            <ImageIcon className="w-3.5 h-3.5 text-sky-300" />
            <span>
              {currentWallpaper.source} · {currentWallpaper.location}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}
