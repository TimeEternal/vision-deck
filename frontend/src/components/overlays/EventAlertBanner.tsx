import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Bell, CheckCircle2, Film, Scale, X } from 'lucide-react'
import { VisionEvent } from '../../types'

interface EventAlertBannerProps {
  events: VisionEvent[]
  camTick: number
  onAction: (ev: VisionEvent) => void
  onDismiss: (id: string) => void
}

const LEVEL_STYLES: Record<string, { border: string; badge: string; iconColor: string }> = {
  success: {
    border: 'border-emerald-400/45 shadow-[0_14px_40px_rgba(16,185,129,0.28)]',
    badge: 'bg-emerald-400/20 text-emerald-200',
    iconColor: 'text-emerald-300',
  },
  warning: {
    border: 'border-amber-400/50 shadow-[0_14px_40px_rgba(245,158,11,0.28)]',
    badge: 'bg-amber-400/20 text-amber-200',
    iconColor: 'text-amber-300',
  },
  critical: {
    border: 'border-rose-400/60 shadow-[0_16px_44px_rgba(244,63,94,0.38)]',
    badge: 'bg-rose-500/25 text-rose-200',
    iconColor: 'text-rose-300',
  },
  info: {
    border: 'border-sky-400/45 shadow-[0_14px_40px_rgba(56,189,248,0.26)]',
    badge: 'bg-sky-400/20 text-sky-200',
    iconColor: 'text-sky-300',
  },
}

export const EventAlertBanner: React.FC<EventAlertBannerProps> = ({
  events,
  camTick,
  onAction,
  onDismiss,
}) => {
  const ev = events[0] || null
  const style = ev ? LEVEL_STYLES[ev.level] || LEVEL_STYLES.info : LEVEL_STYLES.info

  const renderIcon = (kind: string) => {
    if (kind === 'x2d_finish') return <CheckCircle2 className={`w-5 h-5 ${style.iconColor}`} />
    if (kind === 'x2d_alert' || kind === 'kuma_down')
      return <AlertTriangle className={`w-5 h-5 ${style.iconColor}`} />
    if (kind === 'scale_weighin') return <Scale className={`w-5 h-5 ${style.iconColor}`} />
    if (kind === 'emby_new') return <Film className={`w-5 h-5 ${style.iconColor}`} />
    return <Bell className={`w-5 h-5 ${style.iconColor}`} />
  }

  const thumbUrl = ev?.image_url
    ? ev.image_url.includes('/api/ha/camera/')
      ? `${ev.image_url}?t=${camTick}`
      : ev.image_url
    : null

  return (
    <AnimatePresence>
      {ev && (
        <motion.div
          key={ev.id}
          initial={{ opacity: 0, y: -22, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -18, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className={`fixed top-4 right-5 xl:right-7 z-50 w-[90vw] max-w-[440px] vision-dock rounded-[24px] p-3.5 border ${style.border}`}
        >
          <div className="flex items-center gap-3.5">
            {thumbUrl ? (
              <div className="w-16 h-12 rounded-xl overflow-hidden bg-black/50 border border-white/20 shrink-0">
                <img src={thumbUrl} alt={ev.title} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${style.badge}`}>
                {renderIcon(ev.kind)}
              </div>
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white truncate">{ev.title}</span>
                {events.length > 1 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-white/75 font-mono">
                    +{events.length - 1}
                  </span>
                )}
              </div>
              <div className="text-xs text-white/90 font-medium truncate mt-0.5">{ev.subtitle}</div>
              {ev.detail && <div className="text-[11px] text-white/60 truncate mt-0.5">{ev.detail}</div>}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {ev.action && (
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => onAction(ev)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition hover:brightness-110 ${style.badge}`}
                >
                  {ev.action_label || '查看'}
                </motion.button>
              )}
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={() => onDismiss(ev.id)}
                title="关闭通知"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/75 transition"
              >
                <X className="w-3.5 h-3.5" />
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
