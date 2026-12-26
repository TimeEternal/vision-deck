import React from 'react'
import { motion } from 'framer-motion'
import { Moon, Printer, Sun, Thermometer } from 'lucide-react'
import { DashboardData } from '../../types'
import { RollingClock } from '../common/RollingClock'

interface NightClockViewProps {
  timeStr: string
  dateStr: string
  data: DashboardData | null
  onExit: () => void
}

const REASON_LABELS: Record<string, string> = {
  schedule: '深夜自动护眼',
  living_light: '客厅主灯已关 · 护眼模式',
  manual: '手动护眼模式',
}

export const NightClockView: React.FC<NightClockViewProps> = ({
  timeStr,
  dateStr,
  data,
  onExit,
}) => {
  const env = data?.ha?.environment
  const x2d = data?.ha?.x2d
  const reason = data?.night_mode?.reason || 'schedule'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      onClick={onExit}
      className="fixed inset-0 z-40 bg-[#040507] text-amber-100/80 flex flex-col items-center justify-between py-12 px-10 cursor-pointer select-none"
    >
      <div className="flex items-center gap-2 text-xs text-amber-200/45 tracking-wide">
        <Moon className="w-3.5 h-3.5" />
        <span>{REASON_LABELS[reason] || '夜间护眼模式'}</span>
      </div>

      <motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.45 }}
        className="flex flex-col items-center text-center space-y-4"
      >
        <RollingClock
          timeStr={timeStr}
          className="text-[7.5rem] xl:text-[9.5rem] text-amber-100/75 font-mono"
          colonClassName="opacity-70 mx-1"
        />

        <div className="text-lg xl:text-xl font-light text-amber-100/45 flex items-center gap-4">
          <span>{dateStr}</span>
          {env?.living_temp != null && (
            <>
              <span className="opacity-35">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Thermometer className="w-4 h-4 text-amber-300/50" />
                客厅 {env.living_temp}°C / {env.living_hum != null ? `${Math.round(env.living_hum)}%` : '--'}
              </span>
            </>
          )}
          {env?.room2_temp != null && (
            <>
              <span className="opacity-35">·</span>
              <span>房间 {env.room2_temp}°C</span>
            </>
          )}
        </div>

        {x2d?.online && x2d.printing && (
          <div className="mt-4 px-4 py-2 rounded-full border border-amber-200/15 bg-amber-200/5 text-xs text-amber-200/65 flex items-center gap-2.5">
            <Printer className="w-3.5 h-3.5 text-emerald-400/70" />
            <span>X2D 夜间打印中 · {x2d.progress}%</span>
            {x2d.remaining_min > 0 && <span className="opacity-70">剩余 {x2d.remaining_min} 分钟</span>}
          </div>
        )}
      </motion.div>

      <div className="flex items-center gap-2 text-xs text-amber-100/35">
        <Sun className="w-3.5 h-3.5" />
        <span>靠近或挥手自动亮起总览（无人 2 分钟回暗）· 轻触屏幕常亮 30 分钟</span>
      </div>
    </motion.div>
  )
}
