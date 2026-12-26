import React from 'react'
import { Network, Server, Wifi } from 'lucide-react'
import { DashboardData } from '../types'
import { Sparkline } from './Sparkline'

interface InfrastructureCardProps {
  data: DashboardData | null
}

export const InfrastructureCard: React.FC<InfrastructureCardProps> = ({ data }) => {
  const syn = data?.ha?.synology
  const ax6 = data?.ha?.ax6

  const hostLabel = data?.pve?.connected ? 'PVE-8505' : 'SA6400 宿主机'
  const hostCpu = data?.pve?.connected
    ? data.pve.cpu_pct
    : data?.netdata?.connected
      ? data.netdata.cpu_pct
      : syn?.cpu_pct
  const hostRamUsed = data?.pve?.connected
    ? data.pve.ram_used_gb
    : data?.netdata?.connected
      ? data.netdata.ram_used_gb
      : syn?.ram_total_mb && syn?.ram_avail_mb
        ? Number(((syn.ram_total_mb - syn.ram_avail_mb) / 1024).toFixed(1))
        : null
  const hostRamTotal = data?.pve?.connected
    ? data.pve.ram_total_gb
    : data?.netdata?.connected
      ? data.netdata.ram_total_gb
      : syn?.ram_total_mb
        ? Number((syn.ram_total_mb / 1024).toFixed(0))
        : 24

  const hasDown = !!(data?.kuma?.down && data.kuma.down.length > 0)

  return (
    <div className="vision-glass rounded-[22px] p-3 xl:p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs xl:text-sm font-medium">
          <Server className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-sky-300" />
          <span>PVE 与网络</span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span
            title={hasDown ? `离线: ${data!.kuma.down!.join(', ')}` : '全部在线'}
            className={`inline-flex items-center gap-1 ${hasDown ? 'text-amber-300' : 'text-emerald-300'}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                hasDown ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
              }`}
            />
            {data?.kuma?.connected ? `${data.kuma.up}/${data.kuma.total} 在线` : 'Kuma 就绪'}
          </span>
          {data?.docker?.connected && (
            <span className="text-white/55">· {data.docker.running} 容器</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-white/85 mb-1.5">
        <span>
          {hostLabel} · CPU{' '}
          <b className="font-mono text-white">{hostCpu != null ? `${hostCpu}%` : '--'}</b>
        </span>
        <span className="font-mono text-white/75">
          RAM {hostRamUsed != null ? `${hostRamUsed}/${hostRamTotal}G` : '--'}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-700"
          style={{ width: `${Math.min(100, hostCpu || 10)}%` }}
        />
      </div>

      <div className="grid grid-cols-12 gap-2 items-center">
        <div className="col-span-6 space-y-1 text-[11px]">
          <div className="flex items-center gap-1.5 text-white/85 font-mono">
            <Network className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>
              ↑{data?.netdata?.up_mb?.toFixed(1) ?? '0.0'} / ↓
              {data?.netdata?.down_mb?.toFixed(1) ?? '0.0'} MB/s
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-white/60">
            <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              {ax6?.clients
                ? `AX6 Mesh · ${ax6.clients} 设备在线`
                : syn?.upload_kb != null
                  ? `NAS 上传 ${(syn.upload_kb / 1024).toFixed(1)} MB/s`
                  : 'ImmortalWrt · 192.168.1.1'}
            </span>
          </div>
        </div>
        <div className="col-span-6">
          <Sparkline points={data?.netdata?.net_history || []} />
        </div>
      </div>
    </div>
  )
}
