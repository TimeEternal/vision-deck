import React from 'react'
import { HardDrive } from 'lucide-react'
import { DashboardData } from '../types'

interface SynologyCardProps {
  data: DashboardData | null
}

export const SynologyCard: React.FC<SynologyCardProps> = ({ data }) => {
  const syn = data?.ha?.synology
  const vol1Pct = syn?.vol1_pct ?? 75.4
  const vol1UsedNum = syn?.vol1_used_tb != null ? Number(syn.vol1_used_tb) : 60.0
  const vol1Used = vol1UsedNum.toFixed(1)
  const vol1Total =
    syn?.vol1_used_tb != null && syn?.vol1_pct && syn.vol1_pct > 0
      ? (vol1UsedNum / (syn.vol1_pct / 100)).toFixed(1)
      : '79.6'
  const vol2UsedGb =
    syn?.vol2_used_tb != null ? Math.round(Number(syn.vol2_used_tb) * 1024) : 242

  const drives =
    syn?.drives && syn.drives.length > 0
      ? syn.drives
      : [
          { name: 'HDD1', temp: null },
          { name: 'HDD2', temp: null },
          { name: 'HDD3', temp: null },
          { name: 'HDD4', temp: null },
          { name: 'HDD5', temp: null },
          { name: 'NVMe', temp: null },
        ]

  return (
    <div className="vision-glass rounded-[22px] p-3 xl:p-4">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 text-xs xl:text-sm font-medium">
          <HardDrive className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-indigo-300" />
          <span>黑群晖 SA6400</span>
        </div>
        <span className="text-[11px] font-mono text-white/60">NVMe {vol2UsedGb}G / 1.8T</span>
      </div>

      <div className="flex items-baseline justify-between text-xs mb-1.5">
        <span className="font-mono text-white/95">
          {vol1Used} / {vol1Total} TB{' '}
          <span className="text-white/55">({Math.round(vol1Pct)}%)</span>
        </span>
        <span className="text-[11px] text-white/60">
          系统温度 {syn?.temp != null ? `${Math.round(syn.temp)}°C` : '--°C'}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400 transition-all duration-700"
          style={{ width: `${Math.min(100, vol1Pct)}%` }}
        />
      </div>

      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${drives.length}, minmax(0, 1fr))` }}
      >
        {drives.map((d) => {
          const hot = d.temp != null && d.temp >= 45
          return (
            <div
              key={d.name}
              className="rounded-xl bg-white/8 border border-white/10 py-1.5 text-center"
            >
              <div className="text-[9px] text-white/50 truncate px-0.5">{d.name}</div>
              <div
                className={`text-[11px] font-mono font-medium mt-0.5 ${
                  hot ? 'text-amber-300' : 'text-white/90'
                }`}
              >
                {d.temp != null ? `${Math.round(d.temp)}°` : '--'}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
