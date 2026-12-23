import React from 'react'
import { Box, X } from 'lucide-react'
import { DashboardData, EmbeddedAppTarget } from '../../types'

interface SpoolmanModalProps {
  data: DashboardData | null
  onOpenFull: (target: EmbeddedAppTarget) => void
  onClose: () => void
}

export const SpoolmanModal: React.FC<SpoolmanModalProps> = ({ data, onOpenFull, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 bg-black/55 backdrop-blur-lg flex items-center justify-center p-8">
      <div className="vision-glass w-full max-w-5xl max-h-[82vh] rounded-[28px] p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Box className="w-5 h-5 text-amber-300" />
            <h2 className="text-lg font-medium">
              Spoolman 耗材库 · 共 {data?.spoolman?.count ?? 0} 卷（剩余{' '}
              {data?.spoolman?.total_kg ?? 0} kg）
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenFull({
                  title: 'Spoolman 完整管理',
                  url: data?.links?.spoolman || 'http://192.168.1.100:8010',
                })
              }}
              className="px-3.5 py-1.5 rounded-full bg-white/12 hover:bg-white/20 text-xs"
            >
              打开完整 Spoolman
            </button>
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> 返回总览
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 overflow-y-auto pr-1">
          {(data?.spoolman?.spools || []).map((sp) => {
            const pct =
              sp.initial_g > 0 ? Math.min(100, Math.round((sp.remaining_g / sp.initial_g) * 100)) : 0
            return (
              <div key={sp.id} className="vision-pill rounded-2xl p-3 space-y-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-7 h-7 rounded-full border border-white/35 shrink-0"
                    style={{ backgroundColor: sp.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{sp.name}</div>
                    <div className="text-[10px] text-white/55 truncate">
                      {sp.vendor} · {sp.material}
                    </div>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: sp.color }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono text-white/75">
                  <span>{sp.remaining_g}g 剩余</span>
                  <span>{pct}%</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
