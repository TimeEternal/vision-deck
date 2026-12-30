import { ui } from '../strings'
import React from 'react'
import { AlertTriangle, HardDrive } from 'lucide-react'
import { DashboardData } from '../types'

interface SynologyCardProps {
  data: DashboardData | null
}

export const SynologyCard: React.FC<SynologyCardProps> = ({ data }) => {
  const syn = data?.ha?.connected ? data.ha.synology : undefined
  const vol1Pct = syn?.vol1_pct
  const used = syn?.vol1_used_tb
  const total = used != null && vol1Pct != null && vol1Pct > 0 ? used * 100 / vol1Pct : null
  const nvme = syn?.vol2_used_tb
  const drives = syn?.drives ?? []
  const hasHotDrive = drives.some((d) => d.temp != null && d.temp >= 48)

  return (
    <div className={`vision-glass rounded-[22px] p-3 xl:p-4 ${hasHotDrive ? 'border-amber-400/50' : ''}`}>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 text-xs xl:text-sm font-medium">
          <HardDrive className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-indigo-300" />
          <span>{ui.nas}</span>
        </div>
        <span className="text-xs font-mono text-white/85">NVMe {nvme == null ? '—' : Math.round(nvme * 1024) + ' GB'}
          {syn?.vol2_pct != null && ' · ' + Math.round(syn.vol2_pct) + '%'}</span>
      </div>

      <div className="flex items-baseline justify-between text-xs mb-1.5">
        <span className="font-mono text-white/95">
          {used == null ? ui.noCapacity : used.toFixed(1) + (total == null ? '' : ' / ' + total.toFixed(1)) + ' TB'}{' '}
          <span className="text-white/85">{vol1Pct != null && '(' + Math.round(vol1Pct) + '%)'}</span>
        </span>
        <span className="text-xs text-white/85">
          {ui.systemTemp} {syn?.temp != null ? `${Math.round(syn.temp)}°C` : '--°C'}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400 transition-all duration-700"
          style={{ width: `${Math.min(100, vol1Pct ?? 0)}%` }}
        />
      </div>

      {drives.length === 0 ? (
        <p className="py-3 text-xs text-white/80">{!data ? ui.waiting : ui.noDriveTemp}</p>
      ) : <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${drives.length}, minmax(0, 1fr))` }}
      >
        {drives.map((d) => {
          const hot = d.temp != null && d.temp >= 48
          return (
            <div
              key={d.name}
              title={hot ? `${d.name} ${Math.round(d.temp!)}°C · ${ui.highTemp}` : d.name}
              className={`rounded-xl border py-1.5 text-center ${
                hot
                  ? 'bg-amber-500/18 border-amber-300/45'
                  : 'bg-white/8 border-white/12'
              }`}
            >
              <div className="text-[11px] font-medium text-white/85 truncate px-0.5">{d.name}</div>
              <div
                className={`text-xs font-mono font-semibold mt-0.5 inline-flex items-center justify-center gap-0.5 ${
                  hot ? 'text-amber-200' : 'text-white/95'
                }`}
              >
                {hot && <AlertTriangle className="w-3 h-3 shrink-0" aria-label={ui.highTemp} />}
                <span>{d.temp != null ? `${Math.round(d.temp)}°` : '--'}</span>
              </div>
            </div>
          )
        })}
      </div>}
    </div>
  )
}
