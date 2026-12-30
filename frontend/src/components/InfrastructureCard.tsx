import { ui } from '../strings'
import React from 'react'
import { AlertTriangle, CheckCircle2, Network, Server, Wifi, WifiOff } from 'lucide-react'
import { DashboardData } from '../types'
import { Sparkline } from './Sparkline'

interface InfrastructureCardProps {
  data: DashboardData | null
}

export const InfrastructureCard: React.FC<InfrastructureCardProps> = ({ data }) => {
  const syn = data?.ha?.connected ? data.ha.synology : undefined
  const ax6 = data?.ha?.ax6

  const hostLabel = data?.pve?.connected ? 'PVE-8505' : data?.netdata?.connected ? 'Netdata' : syn ? ui.nasHost : ui.host
  const hostCpu = data?.pve?.connected
    ? data.pve.cpu_pct
    : data?.netdata?.connected
      ? data.netdata.cpu_pct
      : syn?.cpu_pct
  const hostRamUsed = data?.pve?.connected
    ? data.pve.ram_used_gb
    : data?.netdata?.connected
      ? data.netdata.ram_used_gb
      : syn?.ram_total_mb && syn.ram_avail_mb != null
        ? Number(((syn.ram_total_mb - syn.ram_avail_mb) / 1024).toFixed(1))
        : null
  const hostRamTotal = data?.pve?.connected
    ? data.pve.ram_total_gb
    : data?.netdata?.connected
      ? data.netdata.ram_total_gb
      : syn?.ram_total_mb
        ? Number((syn.ram_total_mb / 1024).toFixed(0))
        : null

  const kuma = data?.kuma
  const network = data?.netdata?.connected ? data.netdata : null
  const { up, total } = kuma ?? {}
  const monitored = kuma?.connected && total != null && total > 0 && up != null
  const hasDown = monitored && (up < total || !!kuma.down?.length)
  const status = monitored ? ui.online(up, total) : !data ? ui.waiting : kuma?.connected ? ui.noMonitors : ui.kumaOffline

  return (
    <div className={`vision-glass rounded-[22px] p-3 xl:p-4 ${hasDown ? 'border-amber-400/50' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs xl:text-sm font-medium">
          <Server className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-sky-300" />
          <span>{ui.network}</span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span
            title={kuma?.down?.length ? ui.offline + kuma.down.join('、') : status}
            className={`inline-flex items-center gap-1 font-medium ${!monitored ? 'text-white/80' : hasDown ? 'text-amber-200' : 'text-emerald-200'}`}
          >
            {!monitored ? (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            ) : hasDown ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            {status}
          </span>
          {data?.docker?.connected && data.docker.running != null && (
            <span className="text-white/80">
              <span className="text-white/40 mr-1">·</span>
              {ui.containers(data.docker.running)}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-white/90 mb-1.5">
        <span>
          {hostLabel} · CPU{' '}
          <b className="font-mono text-white">{hostCpu != null ? `${hostCpu}%` : '--'}</b>
        </span>
        <span className="font-mono text-white/85">
          RAM {hostRamUsed != null && hostRamTotal != null ? `${hostRamUsed}/${hostRamTotal}G` : '--'}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-700"
          style={{ width: `${Math.min(100, hostCpu ?? 0)}%` }}
        />
      </div>

      <div className="grid grid-cols-12 gap-2.5 items-center">
        <div className="col-span-6 space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5 text-white/90 font-mono">
            <Network className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>
              <span className="text-emerald-200 mr-1.5">↑{network?.up_mb?.toFixed(1) ?? '—'}</span>{' '}
              <span className="text-sky-200">↓{network?.down_mb?.toFixed(1) ?? '—'}</span> MB/s
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-white/80">
            <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span className="truncate">
              {ax6?.online && ax6.clients != null
                ? ui.devices(ax6.clients)
                : syn?.upload_kb != null
                  ? ui.nasUpload((syn.upload_kb / 1024).toFixed(1))
                  : ui.noNetwork}
            </span>
          </div>
        </div>
        <div className="col-span-6 space-y-1">
          <div className="flex items-center justify-end gap-2.5 text-[11px] font-medium text-white/80">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-0.5 rounded-full bg-sky-400" />
              ↓ {ui.download}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 border-t border-dashed border-emerald-400" />
              ↑ {ui.upload}
            </span>
          </div>
          <Sparkline points={network?.net_history || []} />
        </div>
      </div>
    </div>
  )
}
