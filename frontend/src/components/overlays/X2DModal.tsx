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
    <GlassModal panelClassName="w-full max-w-5xl rounded-[28px] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Printer className="w-5 h-5 text-emerald-300" />
            <h2 className="text-lg font-medium">拓竹 Bambu Lab X2D · 实时监控与双 AMS 2 Pro</h2>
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
                仓灯 {x2d?.chamber_light ? '已开' : '已关'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" /> 返回总览 (Esc)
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
                      ? 'X2D 摄像头画面暂时不可用，正在自动重试…'
                      : 'X2D 摄像头当前离线'
                    : '配置 HA Token 后实时加载 X2D 摄像头画面'}
                </p>
              </div>
            )}
          </div>

          <div className="col-span-5 flex flex-col justify-between space-y-3">
            <div className="vision-pill rounded-2xl p-4 space-y-2.5">
              <div className="flex justify-between text-sm">
                <span className="text-white/70">状态</span>
                <span className="font-medium text-emerald-300">
                  {x2d?.printing ? `打印中 · ${x2d.progress}%` : x2d?.online ? '在线待命' : '离线'}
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
                  <div className="text-white/50 text-[10px]">左 / 右喷嘴</div>
                  <div className="mt-0.5">
                    {x2d?.left_nozzle ?? '--'}°C / {x2d?.right_nozzle ?? '--'}°C
                  </div>
                </div>
                <div className="bg-white/6 rounded-xl p-2">
                  <div className="text-white/50 text-[10px]">仓温 / 热床</div>
                  <div className="mt-0.5">
                    {x2d?.chamber_temp ?? '--'}°C / {x2d?.bed_temp ?? '--'}°C
                  </div>
                </div>
              </div>
            </div>

            <div className="vision-pill rounded-2xl p-4">
              <div className="text-xs text-white/60 mb-2.5">双 AMS 2 Pro · 8 槽耗材状态</div>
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
                      {tray.empty ? '空槽' : tray.type || '料'}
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
