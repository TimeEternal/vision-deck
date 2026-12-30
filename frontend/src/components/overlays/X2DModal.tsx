import { ui } from '../../strings'
import React, { useEffect, useState } from 'react'
import { Lightbulb, Printer, Video, X } from 'lucide-react'
import { AmsTray, X2DState } from '../../types'
import { GlassModal } from '../common/GlassModal'

interface X2DModalProps {
  haConnected: boolean
  x2d?: X2DState
  amsList: AmsTray[]
  camTick: number
  onToggleLight: () => void
  onClose: () => void
}

export const X2DModal: React.FC<X2DModalProps> = ({
  haConnected,
  x2d,
  amsList,
  camTick,
  onToggleLight,
  onClose,
}) => {
  const [camFailed, setCamFailed] = useState(false)

  useEffect(() => {
    setCamFailed(false)
  }, [camTick, x2d?.camera_url])

  return (
    <GlassModal label={ui.printer} panelClassName="w-full max-w-5xl rounded-[28px] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Printer className="w-5 h-5 text-emerald-300" />
            <h2 className="text-lg font-medium">{ui.monitorTitle}</h2>
          </div>
          <div className="flex items-center gap-2">
            {haConnected && (
              <button
                type="button"
                onClick={onToggleLight}
                className={`px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 border transition ${
                  x2d?.chamber_light
                    ? 'bg-amber-400/25 border-amber-300/40 text-amber-100'
                    : 'bg-white/10 border-white/15 text-white/80'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {x2d?.chamber_light ? ui.lightOn : ui.lightOff}
              </button>
            )}
            <button
              type="button"
              aria-label={ui.back} onClick={onClose}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" /> {ui.backEsc}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-7 aspect-video rounded-2xl overflow-hidden bg-black/60 border border-white/15 relative flex items-center justify-center">
            {haConnected && x2d?.online && x2d?.camera_url && !camFailed ? (
              <img
                src={`${x2d.camera_url}?t=${camTick}`}
                alt="X2D Live"
                className="w-full h-full object-cover"
                onError={() => setCamFailed(true)}
              />
            ) : (
              <div className="text-center text-white/50 text-sm space-y-2">
                <Video className="w-8 h-8 mx-auto opacity-50" />
                <p>
                  {haConnected
                    ? camFailed
                      ? ui.cameraRetry
                      : ui.cameraOffline
                    : ui.cameraSetup}
                </p>
              </div>
            )}
          </div>

          <div className="col-span-5 flex flex-col justify-between space-y-3">
            <div className="vision-pill rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between text-sm">
                <span className="text-white/70">{ui.status}</span>
                <span className={`font-medium ${x2d?.online ? 'text-emerald-300' : 'text-white/75'}`}>
                  {x2d?.printing ? ui.printing(x2d.progress) : x2d?.online ? ui.standby : ui.printerOffline}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400"
                  style={{ width: `${x2d?.progress || 0}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-mono">
                <div className="bg-white/6 rounded-xl p-2">
                  <div className="text-white/50 text-[10px]">{ui.nozzles}</div>
                  <div className="mt-0.5">
                    {x2d?.left_nozzle ?? '--'}°C / {x2d?.right_nozzle ?? '--'}°C
                  </div>
                </div>
                <div className="bg-white/6 rounded-xl p-2">
                  <div className="text-white/50 text-[10px]">{ui.chamber}</div>
                  <div className="mt-0.5">
                    {x2d?.chamber_temp ?? '--'}°C / {x2d?.bed_temp ?? '--'}°C
                  </div>
                </div>
              </div>
            </div>

            <div className="vision-pill rounded-2xl p-4">
              <div className="text-xs text-white/60 mb-2.5">{ui.trays}</div>
              <div className="grid grid-cols-4 gap-2">
                {amsList.map((tray) => (
                  <div
                    key={tray.slot}
                    className="rounded-xl bg-white/6 border border-white/10 p-2 text-center"
                  >
                    <div
                      className="w-6 h-6 rounded-full mx-auto border border-white/35 shadow"
                      style={{ backgroundColor: tray.color }}
                    />
                    <div className="text-[10px] text-white/85 mt-1 truncate">
                      {tray.empty ? ui.emptyTray : tray.type || ui.material}
                    </div>
                    <div className="text-[9px] text-white/50">
                      {!tray.empty && tray.remain != null && tray.remain >= 0
                        ? `${Math.round(tray.remain)}%`
                        : tray.slot}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
    </GlassModal>
  )
}
