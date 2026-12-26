import React from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ExternalLink, Film, Pause, Star, Thermometer } from 'lucide-react'
import { DashboardData, EmbySession, EmbeddedAppTarget } from '../../types'
import { formatSec } from '../../utils/format'

interface EmbyCinemaSceneProps {
  timeStr: string
  data: DashboardData | null
  session: EmbySession
  elapsedOffsetSec: number
  onOpenApp: (target: EmbeddedAppTarget) => void
  onExit: () => void
}

export const EmbyCinemaScene: React.FC<EmbyCinemaSceneProps> = ({
  timeStr,
  data,
  session,
  elapsedOffsetSec,
  onOpenApp,
  onExit,
}) => {
  const env = data?.ha?.environment
  const pos = session.paused
    ? session.position_sec
    : Math.min(session.duration_sec || Infinity, session.position_sec + elapsedOffsetSec)
  const pct =
    session.duration_sec > 0
      ? Math.min(100, (pos / session.duration_sec) * 100)
      : session.progress_pct || 0
  const remainingSec = Math.max(0, (session.duration_sec || 0) - pos)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      onClick={onExit}
      className="fixed inset-0 z-30 overflow-hidden bg-slate-950 text-white cursor-pointer select-none"
    >
      {/* Full-bleed Ambient Backdrop */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-105 blur-md opacity-55 transition-all duration-1000"
        style={{
          backgroundImage: `url(${session.backdrop_url || session.cover_hd_url || session.cover_url})`,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-950/80" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/50" />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-8 pt-6">
        <div className="vision-glass-subtle rounded-full px-3.5 py-1.5 text-xs flex items-center gap-2 text-emerald-200">
          <Film className="w-3.5 h-3.5" />
          <span>NOW PLAYING · EMBY 影院模式</span>
          {session.paused && (
            <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-400/25 text-amber-200 inline-flex items-center gap-1 text-[10px]">
              <Pause className="w-2.5 h-2.5" /> 已暂停
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="vision-glass-subtle rounded-full px-3.5 py-1.5 text-xs font-mono text-white/85 flex items-center gap-2">
            <span>{timeStr}</span>
            {env?.living_temp != null && (
              <>
                <span className="text-white/30">·</span>
                <span className="inline-flex items-center gap-1">
                  <Thermometer className="w-3 h-3 text-amber-300" />
                  {env.living_temp}°C
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onExit()
            }}
            className="vision-glass-subtle rounded-full px-3.5 py-1.5 text-xs text-white/90 hover:bg-white/20 inline-flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> 返回总览
          </button>
        </div>
      </div>

      {/* Center Cinema Stage */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 h-[calc(100%-130px)] px-10 xl:px-16 flex items-center gap-9 xl:gap-14 max-w-6xl mx-auto"
      >
        <div className="relative w-[220px] xl:w-[290px] aspect-[2/3] rounded-[26px] overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.75)] border border-white/25 shrink-0">
          <img
            src={session.cover_hd_url || session.cover_url}
            alt={session.title}
            className="w-full h-full object-cover"
          />
          {session.quality && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/20 text-[10px] font-mono tracking-wider text-emerald-200">
              {session.quality}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/70">
              {session.year && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/12 border border-white/15 font-mono">
                  {session.year}
                </span>
              )}
              {session.rating != null && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/25 inline-flex items-center gap-1 font-mono">
                  <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                  {Number(session.rating).toFixed(1)}
                </span>
              )}
              {(session.genres || []).map((g) => (
                <span key={g} className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/75">
                  {g}
                </span>
              ))}
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/15 text-emerald-200 border border-emerald-300/20">
                {session.device}
              </span>
            </div>

            <h1 className="text-3xl xl:text-5xl font-semibold tracking-tight text-shadow-hero leading-tight truncate">
              {session.title}
            </h1>
            {session.subtitle && (
              <div className="text-base xl:text-xl text-white/75 font-light truncate">
                {session.subtitle}
              </div>
            )}
          </div>

          {session.overview && (
            <p className="text-xs xl:text-sm text-white/65 leading-relaxed max-w-2xl line-clamp-3">
              {session.overview}
            </p>
          )}

          <div className="vision-glass rounded-2xl p-4 xl:p-5 space-y-2.5 max-w-2xl">
            <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs xl:text-sm font-mono text-white/80">
              <span>{formatSec(pos)}</span>
              <span className="text-white/55 text-[11px]">
                {session.paused ? '已暂停' : `剩余 ${formatSec(remainingSec)}`}
              </span>
              <span>{formatSec(session.duration_sec)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onOpenApp({
                  title: 'Emby 影音库',
                  url: data?.links?.emby || 'http://192.168.1.100:7003',
                })
              }
              className="vision-pill rounded-full px-4 py-2 text-xs text-white/90 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-300" /> 打开 Emby 面板
            </button>
            <span className="text-[11px] text-white/45">点击背景任意处或按 Esc 返回战情总览</span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
