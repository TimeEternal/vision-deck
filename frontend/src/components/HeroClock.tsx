import { ui } from '../strings'
import React from 'react'
import { Cloud, Heart, Home, Sparkles, Sun, Thermometer } from 'lucide-react'
import { DashboardData } from '../types'
import { WEATHER_CN } from '../utils/format'
import { RollingClock } from './common/RollingClock'

interface HeroClockProps {
  timeStr: string
  dateStr: string
  data: DashboardData | null
  onOpenSettings: () => void
}

export const HeroClock: React.FC<HeroClockProps> = ({
  timeStr,
  dateStr,
  data,
  onOpenSettings,
}) => {
  const haConnected = !!data?.ha?.connected
  const weather = data?.ha?.weather
  const env = data?.ha?.environment
  const health = data?.ha?.health

  return (
    <div className="pt-0.5 pl-1">
      <div className="flex items-baseline gap-3.5 text-shadow-hero">
        <RollingClock timeStr={timeStr} className="text-[4.25rem] xl:text-[6rem]" />
        <div className="space-y-1">
          <div className="text-base xl:text-xl font-light text-white/90 flex items-center gap-2">
            <span>{dateStr}</span>
            {weather?.temperature != null && (
              <>
                <span className="opacity-45">·</span>
                <span className="inline-flex items-center gap-1">
                  {weather.condition?.includes('rain') ? (
                    <Cloud className="w-4 h-4 text-sky-300" />
                  ) : (
                    <Sun className="w-4 h-4 text-amber-300" />
                  )}
                  {weather.temperature}°C {WEATHER_CN[weather.condition] || ''}
                </span>
              </>
            )}
          </div>
          {data && !haConnected && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="vision-glass-subtle px-3 py-1 rounded-full text-[11px] text-amber-200/95 hover:bg-amber-400/20 transition inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3 h-3" />
              {ui.connectHa}
            </button>
          )}
        </div>
      </div>

      {/* Compact Environment + Huawei Health Frosted Pill */}
      <div className="mt-2.5 xl:mt-3.5 inline-flex flex-wrap items-center gap-2.5 xl:gap-3 vision-glass-subtle px-3.5 py-1.5 rounded-full text-xs xl:text-sm text-white/90">
        <span className="inline-flex items-center gap-1.5">
          <Thermometer className="w-3.5 h-3.5 text-amber-300" />
          {ui.living} {env?.living_temp != null ? `${env.living_temp}°C` : '--°C'} /{' '}
          {env?.living_hum != null ? `${Math.round(env.living_hum)}%` : '--%'}
        </span>
        <span className="text-white/25">|</span>
        <span className="inline-flex items-center gap-1.5">
          <Home className="w-3.5 h-3.5 text-sky-300" />
          {ui.room} {env?.room2_temp != null ? `${env.room2_temp}°C` : '--°C'} /{' '}
          {env?.room2_hum != null ? `${Math.round(env.room2_hum)}%` : '--%'}
        </span>
        <span className="text-white/25">|</span>
        <span className="inline-flex items-center gap-1.5">
          <Heart className="w-3.5 h-3.5 text-rose-400" />
          {ui.steps(health?.steps?.toLocaleString() ?? '--')}
          {health?.heart_rate ? ` · ${health.heart_rate} bpm` : ''}
          {health?.weight_kg != null ? ` · ${health.weight_kg.toFixed(1)}kg` : ''}
          {health?.body_fat_pct != null ? ` (${health.body_fat_pct.toFixed(1)}%)` : ''}
        </span>
      </div>
    </div>
  )
}
