import { ui } from '../strings'
import React from 'react'
import { motion } from 'framer-motion'
import { Droplets, Flame, Home, Lamp, Lightbulb, Snowflake, Volume2 } from 'lucide-react'
import { SmartControl } from '../types'

const FALLBACK_CONTROLS: SmartControl[] = [
  { id: 'living_light', entity_id: '', domain: 'switch', name: '客厅主灯', icon: 'light', active: false, status: ui.x2dWaitHa, accent: 'amber', controllable: false },
  { id: 'midea_ac', entity_id: '', domain: 'climate', name: '美的空调', icon: 'ac', active: false, status: '--', accent: 'sky', controllable: false },
  { id: 'dehumidifier', entity_id: '', domain: 'humidifier', name: '米家除湿机', icon: 'droplet', active: false, status: '--', accent: 'cyan', controllable: false },
  { id: 'heater', entity_id: '', domain: 'climate', name: '踢脚线暖器', icon: 'flame', active: false, status: '--', accent: 'orange', controllable: false },
  { id: 'bedroom_light', entity_id: '', domain: 'switch', name: '卧室主灯', icon: 'lamp', active: false, status: '--', accent: 'amber', controllable: false },
  { id: 'xiaoai', entity_id: '', domain: 'media_player', name: '小爱音箱 Pro', icon: 'speaker', active: false, status: '--', accent: 'indigo', controllable: false },
]

const ACCENT_GLOW: Record<string, string> = {
  amber: 'bg-gradient-to-br from-amber-400/35 to-orange-500/22 border-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.24)]',
  sky: 'bg-gradient-to-br from-sky-400/35 to-blue-500/22 border-sky-300/60 shadow-[0_0_24px_rgba(56,189,248,0.24)]',
  cyan: 'bg-gradient-to-br from-cyan-400/35 to-teal-500/22 border-cyan-300/60 shadow-[0_0_24px_rgba(34,211,238,0.24)]',
  orange: 'bg-gradient-to-br from-orange-400/35 to-red-500/22 border-orange-300/60 shadow-[0_0_24px_rgba(251,146,60,0.24)]',
  indigo: 'bg-gradient-to-br from-indigo-400/35 to-purple-500/22 border-indigo-300/60 shadow-[0_0_24px_rgba(129,140,248,0.24)]',
}

function ControlIcon({ name, active }: { name: string; active: boolean }) {
  const cls = `w-4 h-4 ${active ? 'text-white' : 'text-white/75'}`
  switch (name) {
    case 'light': return <Lightbulb className={cls} />
    case 'lamp': return <Lamp className={cls} />
    case 'ac': return <Snowflake className={cls} />
    case 'droplet': return <Droplets className={cls} />
    case 'flame': return <Flame className={cls} />
    case 'speaker': return <Volume2 className={cls} />
    default: return <Home className={cls} />
  }
}

interface SmartHomeCardProps {
  connected: boolean
  controls?: SmartControl[]
  busyId: string | null
  onToggle: (ctrl: SmartControl) => void
}

export const SmartHomeCard: React.FC<SmartHomeCardProps> = ({
  connected,
  controls,
  busyId,
  onToggle,
}) => {
  const list = connected && controls?.length ? controls : FALLBACK_CONTROLS

  return (
    <div className="col-span-7 vision-glass rounded-[22px] p-3 xl:p-4">
      <div className="flex items-center justify-between mb-2 xl:mb-3 px-0.5">
        <div className="flex items-center gap-2 text-xs xl:text-sm font-medium text-white/95">
          <Home className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-amber-300" />
          <span>{ui.smartHomeTitle}</span>
        </div>
        <span className="text-xs text-white/80">
          {connected ? ui.smartHomeLive : ui.smartHomeWaitHa}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {list.map((ctrl) => (
          <motion.button
            type="button"
            key={ctrl.id}
            aria-pressed={ctrl.active}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            disabled={busyId === ctrl.id}
            onClick={() => onToggle(ctrl)}
            className={`rounded-2xl px-2.5 py-2 xl:px-3 xl:py-2.5 text-left flex items-center gap-2 border transition-colors ${
              ctrl.active ? ACCENT_GLOW[ctrl.accent] || ACCENT_GLOW.indigo : 'vision-pill'
            } ${busyId === ctrl.id ? 'opacity-60' : ''}`}
          >
            <div
              className={`w-7 h-7 xl:w-8 xl:h-8 rounded-full flex items-center justify-center shrink-0 ${
                ctrl.active ? 'bg-white/25' : 'bg-white/10'
              }`}
            >
              <ControlIcon name={ctrl.icon} active={ctrl.active} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <div className="text-xs font-medium truncate text-white/95">
                  {ctrl.name}
                </div>
                {ctrl.active && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-white shrink-0"
                    aria-label={ui.smartHomeOn}
                  />
                )}
              </div>
              <div className="text-xs truncate text-white/80 mt-0.5">
                {ctrl.status}
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  )
}
