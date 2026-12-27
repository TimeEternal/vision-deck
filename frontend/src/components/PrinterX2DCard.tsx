import React, { useEffect, useState } from 'react'
import { ChevronRight, Printer } from 'lucide-react'
import { AmsTray, DashboardData } from '../types'
import { formatDurationMin } from '../utils/format'

interface PrinterX2DCardProps {
  data: DashboardData | null
  amsList: AmsTray[]
  camTick: number
  onExpand: () => void
}

export const PrinterX2DCard: React.FC<PrinterX2DCardProps> = ({
  data,
  amsList,
  camTick,
  onExpand,
}) => {
  const haConnected = !!data?.ha?.connected
  const x2d = data?.ha?.x2d
  const collapsed = haConnected && x2d && !x2d.printing && !!data?.prefs?.auto_collapse_x2d_idle
  const [camFailed, setCamFailed] = useState(false)

  useEffect(() => {
    setCamFailed(false)
  }, [camTick, x2d?.camera_url])

  return (
    <div
      onClick={onExpand}
      className="vision-glass rounded-[22px] p-3 xl:p-4 cursor-pointer hover:border-white/25 transition-all"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Printer className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-emerald-300" />
          <span className="text-xs xl:text-sm font-medium">拓竹 X2D</span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full ${
              x2d?.printing
                ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/30'
                : x2d?.online
                  ? 'bg-sky-400/15 text-sky-200 border border-sky-400/25'
                  : 'bg-white/10 text-white/65'
            }`}
          >
            {x2d?.printing
              ? `打印中 · ${x2d.progress}%`
              : haConnected
                ? x2d?.online
                  ? '在线待命'
                  : '已离线'
                : '待连 HA'}
          </span>
        </div>
        <span className="text-[11px] text-white/55 inline-flex items-center gap-0.5">
          放大 <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>

      {!collapsed ? (
        <div className="flex gap-3 items-center">
          <div className="w-[100px] h-[68px] xl:w-[116px] xl:h-[78px] rounded-2xl overflow-hidden bg-black/45 border border-white/10 shrink-0 relative flex flex-col items-center justify-center gap-1">
            {haConnected && x2d?.online && x2d?.camera_url && !camFailed ? (
              <img
                src={`${x2d.camera_url}?t=${camTick}`}
                alt="X2D"
                className="w-full h-full object-cover"
                onError={() => setCamFailed(true)}
              />
            ) : (
              <>
                <Printer className="w-5 h-5 text-white/30" />
                <span className="text-[10px] text-white/40">
                  {haConnected ? (x2d?.online ? (camFailed ? '画面重连中' : '画面就绪') : '电源已关') : '待连 HA'}
                </span>
              </>
            )}
            {x2d?.printing && (
              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-500/80 text-[9px] font-semibold tracking-wider">
                LIVE
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-medium truncate text-white/95">
                {x2d?.printing && x2d.filename
                  ? x2d.filename.replace(/\.gcode(\.3mf)?$/i, '')
                  : x2d?.printing
                    ? `${x2d.progress}%`
                    : '双喷嘴待命'}
              </span>
              <span className="text-[11px] text-white/65 shrink-0 ml-2">
                {x2d?.printing ? `剩 ${formatDurationMin(x2d.remaining_min)}` : ''}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${x2d?.printing ? x2d.progress : 0}%` }}
              />
            </div>

            <div className="text-[11px] text-white/70 flex items-center justify-between font-mono">
              <span>
                喷嘴 {x2d?.left_nozzle != null ? Math.round(x2d.left_nozzle) : '--'}°/
                {x2d?.right_nozzle != null ? Math.round(x2d.right_nozzle) : '--'}°
              </span>
              <span>仓温 {x2d?.chamber_temp != null ? Math.round(x2d.chamber_temp) : '--'}°C</span>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-1.5">
                {amsList.slice(0, 8).map((tray) => (
                  <span
                    key={tray.slot}
                    title={`${tray.slot}: ${tray.name} (${tray.type})`}
                    className={`w-3 h-3 rounded-full border ${
                      tray.empty ? 'border-white/20 opacity-35' : 'border-white/40 shadow-sm'
                    }`}
                    style={{ backgroundColor: tray.color }}
                  />
                ))}
              </div>
              <span className="text-[10px] text-white/45">
                {x2d?.online ? 'AMS×2' : `库存 ${data?.spoolman?.count ?? 0} 卷`}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between text-xs text-white/70">
          <span>
            仓温 {x2d?.chamber_temp != null ? `${Math.round(x2d.chamber_temp)}°C` : '--'} · Spoolman{' '}
            {data?.spoolman?.count ?? '--'} 卷
          </span>
          <div className="flex items-center gap-1">
            {amsList.slice(0, 8).map((tray) => (
              <span
                key={tray.slot}
                className="w-2.5 h-2.5 rounded-full border border-white/30"
                style={{ backgroundColor: tray.color }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
