import { ui } from '../strings'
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
      className={`vision-glass rounded-[22px] p-3 xl:p-4 cursor-pointer hover:border-white/30 transition-all ${
        x2d?.printing ? 'border-emerald-300/45 shadow-[0_0_24px_rgba(52,211,153,0.16)]' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Printer className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-emerald-300" />
          <span className="text-xs xl:text-sm font-medium">{ui.x2dTitle}</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-medium ${
              x2d?.printing
                ? 'bg-emerald-400/20 text-emerald-100 border border-emerald-400/35'
                : x2d?.online
                  ? 'bg-sky-400/18 text-sky-100 border border-sky-400/30'
                  : 'bg-white/12 text-white/85'
            }`}
          >
            {x2d?.printing
              ? ui.x2dPrinting(x2d.progress)
              : haConnected
                ? x2d?.online
                  ? ui.x2dStandby
                  : ui.x2dOffline
                : ui.x2dWaitHa}
          </span>
        </div>
        <span className="text-xs text-white/80 inline-flex items-center gap-0.5">
          {ui.x2dExpand} <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>

      {!collapsed ? (
        <div className="flex gap-3 items-center">
          <div className="w-[100px] h-[68px] xl:w-[116px] xl:h-[78px] rounded-2xl overflow-hidden bg-black/45 border border-white/12 shrink-0 relative flex flex-col items-center justify-center gap-1">
            {haConnected && x2d?.online && x2d?.camera_url && !camFailed ? (
              <img
                src={`${x2d.camera_url}?t=${camTick}`}
                alt="X2D"
                className="w-full h-full object-cover"
                onError={() => setCamFailed(true)}
              />
            ) : (
              <>
                <Printer className="w-5 h-5 text-white/65" />
                <span className="text-[11px] text-white/80">
                  {haConnected ? (x2d?.online ? (camFailed ? ui.x2dCamRetry : ui.x2dCamReady) : ui.x2dPowerOff) : ui.x2dWaitHa}
                </span>
              </>
            )}
            {x2d?.printing && (
              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-[10px] font-bold tracking-wider text-white">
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
                    : ui.x2dDualStandby}
              </span>
              <span className="text-xs text-white/85 shrink-0 ml-2 font-mono">
                {x2d?.printing ? ui.x2dRemaining(formatDurationMin(x2d.remaining_min)) : ''}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${x2d?.printing ? x2d.progress : 0}%` }}
              />
            </div>

            <div className="text-xs text-white/85 flex items-center justify-between font-mono">
              <span>
                {ui.x2dNozzle} {x2d?.left_nozzle != null ? Math.round(x2d.left_nozzle) : '--'}°/
                {x2d?.right_nozzle != null ? Math.round(x2d.right_nozzle) : '--'}°
              </span>
              <span>{ui.x2dChamber} {x2d?.chamber_temp != null ? Math.round(x2d.chamber_temp) : '--'}°C</span>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <div className="flex items-center gap-1.5">
                {amsList.slice(0, 8).map((tray) => (
                  <span
                    key={tray.slot}
                    title={`${tray.slot}: ${tray.name} (${tray.type})`}
                    className={`w-3 h-3 rounded-full border ${
                      tray.empty ? 'border-white/25 opacity-40' : 'border-white/50 shadow-sm'
                    }`}
                    style={{ backgroundColor: tray.color }}
                  />
                ))}
              </div>
              <span className="text-xs text-white/80">
                {x2d?.online ? 'AMS×2' : ui.x2dStock(data?.spoolman?.count ?? 0)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between text-xs text-white/85">
          <span>
            {ui.x2dCollapsedSummary(
              x2d?.chamber_temp != null ? `${Math.round(x2d.chamber_temp)}°C` : '--',
              data?.spoolman?.count ?? '--',
            )}
          </span>
          <div className="flex items-center gap-1">
            {amsList.slice(0, 8).map((tray) => (
              <span
                key={tray.slot}
                className="w-2.5 h-2.5 rounded-full border border-white/35"
                style={{ backgroundColor: tray.color }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
