import { ui } from '../../strings'
import React from 'react'
import { Box, X } from 'lucide-react'
import { DashboardData, EmbeddedAppTarget } from '../../types'
import { buildEmbeddedAppTarget } from '../../utils/format'
import { GlassModal } from '../common/GlassModal'

interface SpoolmanModalProps {
  data: DashboardData | null
  onOpenFull: (target: EmbeddedAppTarget) => void
  onClose: () => void
}

export const SpoolmanModal: React.FC<SpoolmanModalProps> = ({ data, onOpenFull, onClose }) => {
  return (
    <GlassModal label={ui.spools} panelClassName="w-full max-w-5xl max-h-[82vh] rounded-[28px] p-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Box className="w-5 h-5 text-amber-300" />
            <h2 className="text-lg font-medium">
              {data?.spoolman?.connected
                ? ui.inventory(data.spoolman.count, data.spoolman.total_kg)
                : data ? ui.spoolmanOffline : ui.waiting}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenFull(buildEmbeddedAppTarget('spoolman', data?.links))
              }}
              className="px-3.5 py-1.5 rounded-full bg-white/12 hover:bg-white/20 text-xs"
            >
              {ui.openSpoolman}
            </button>
            <button
              type="button"
              aria-label={ui.back} onClick={onClose}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> {ui.back}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 overflow-y-auto pr-1">
          {data?.spoolman?.connected && !data.spoolman.spools?.length && (
            <p className="col-span-full py-6 text-center text-sm text-white/80">{ui.noSpools}</p>
          )}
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
                  <span>{ui.remaining(sp.remaining_g)}</span>
                  <span>{pct}%</span>
                </div>
              </div>
            )
          })}
        </div>
    </GlassModal>
  )
}
