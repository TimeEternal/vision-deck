import React, { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, Disc3, ExternalLink, Music2 } from 'lucide-react'
import { DashboardData, EmbeddedAppTarget } from '../../types'
import { useNavidromeLyrics } from '../../hooks/useNavidromeLyrics'
import { formatSec } from '../../utils/format'

interface NavidromeVinylSceneProps {
  timeStr: string
  data: DashboardData | null
  onOpenApp: (target: EmbeddedAppTarget) => void
  onExit: () => void
}

export const NavidromeVinylScene: React.FC<NavidromeVinylSceneProps> = ({
  timeStr,
  data,
  onOpenApp,
  onExit,
}) => {
  const navi = data?.navidrome
  const env = data?.ha?.environment
  const activeLineRef = useRef<HTMLDivElement | null>(null)

  const { lyrics, loading, elapsedSec, activeIndex } = useNavidromeLyrics(
    !!navi?.playing,
    navi?.id || '',
    navi?.minutes_ago || 0,
    navi?.duration || 0,
  )

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [activeIndex])

  const coverUrl = navi?.cover_hd_url || navi?.cover_url || ''
  const trackDur = navi?.duration || 0
  const trackPct = trackDur > 0 ? Math.min(100, (elapsedSec / trackDur) * 100) : 0

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      onClick={onExit}
      className="fixed inset-0 z-30 overflow-hidden bg-slate-950 text-white cursor-pointer select-none"
    >
      {coverUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center scale-125 blur-3xl opacity-50 transition-all duration-1000"
          style={{ backgroundImage: `url(${coverUrl})` }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950/75 via-slate-900/55 to-black/85" />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-8 pt-6">
        <div className="vision-glass-subtle rounded-full px-3.5 py-1.5 text-xs flex items-center gap-2 text-sky-200">
          <Music2 className="w-3.5 h-3.5" />
          <span>NOW PLAYING · NAVIDROME 黑胶歌词屏</span>
          <div className="flex items-end gap-[2px] h-3 ml-1">
            <span className="w-[2.5px] h-full bg-sky-300 rounded-full eq-bar-1" />
            <span className="w-[2.5px] h-full bg-emerald-300 rounded-full eq-bar-2" />
            <span className="w-[2.5px] h-full bg-sky-300 rounded-full eq-bar-3" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="vision-glass-subtle rounded-full px-3.5 py-1.5 text-xs font-mono text-white/85 flex items-center gap-2">
            <span>{timeStr}</span>
            {env?.living_temp != null && (
              <>
                <span className="text-white/30">·</span>
                <span>{env.living_temp}°C</span>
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

      {/* Center Vinyl + Synced Lyrics Grid */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 h-[calc(100%-120px)] px-10 xl:px-16 grid grid-cols-12 items-center gap-8 max-w-6xl mx-auto"
      >
        <div className="col-span-5 flex flex-col items-center text-center space-y-5">
          <div className="relative w-[220px] h-[220px] xl:w-[280px] xl:h-[280px] flex items-center justify-center">
            <div
              className="w-full h-full rounded-full vinyl-spin flex items-center justify-center shadow-[0_24px_60px_rgba(0,0,0,0.75)] border border-white/15"
              style={{
                background:
                  'radial-gradient(circle at center, #111827 0%, #0b0f19 38%, #1f2937 40%, #0a0d14 55%, #1e293b 57%, #090d16 74%, #111827 100%)',
              }}
            >
              <div className="w-[54%] h-[54%] rounded-full overflow-hidden border-2 border-white/25 shadow-inner relative">
                {coverUrl ? (
                  <img src={coverUrl} alt={navi?.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                    <Disc3 className="w-12 h-12 text-sky-300" />
                  </div>
                )}
                <div className="absolute inset-0 m-auto w-5 h-5 rounded-full bg-slate-950/90 border border-white/30" />
              </div>
            </div>
          </div>

          <div className="space-y-1.5 max-w-full px-2">
            <h1 className="text-2xl xl:text-3xl font-semibold tracking-tight text-shadow-hero truncate">
              {navi?.title || '未知曲目'}
            </h1>
            <div className="text-sm xl:text-base text-white/75 truncate">
              {navi?.artist || '未知歌手'}
              {navi?.album ? ` · ${navi.album}` : ''}
            </div>
            <div className="flex items-center justify-center gap-2 pt-1 text-[11px] font-mono">
              <span className="px-2.5 py-0.5 rounded-full bg-sky-400/20 text-sky-200 border border-sky-300/25">
                {[navi?.suffix, navi?.bitrate ? `${navi.bitrate}k` : ''].filter(Boolean).join(' · ') || 'Hi-Fi'}
              </span>
              {navi?.player && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/70">
                  {navi.player}
                </span>
              )}
            </div>
          </div>

          {trackDur > 0 && (
            <div className="w-full max-w-xs space-y-1">
              <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-300 transition-all duration-700"
                  style={{ width: `${trackPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-white/55">
                <span>{formatSec(elapsedSec)}</span>
                <span>{formatSec(trackDur)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="col-span-7 h-[74%] vision-glass rounded-[28px] p-6 xl:p-8 flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between text-[11px] text-white/55 pb-2 border-b border-white/10">
            <span>{lyrics.synced ? '同步歌词 · LRC' : lyrics.lines.length ? '纯文本歌词' : '无损聆听'}</span>
            <button
              type="button"
              onClick={() =>
                onOpenApp({
                  title: 'Navidrome 音乐库',
                  url: data?.links?.navidrome || 'http://192.168.1.100:7006',
                })
              }
              className="hover:text-white inline-flex items-center gap-1 transition"
            >
              <ExternalLink className="w-3 h-3" /> 打开 Navidrome
            </button>
          </div>

          <div className="flex-1 overflow-y-auto lyrics-mask py-10 px-2 space-y-4">
            {loading ? (
              <div className="h-full flex items-center justify-center text-sm text-white/50">
                正在加载歌词…
              </div>
            ) : lyrics.lines.length > 0 ? (
              lyrics.lines.map((ln, idx) => {
                const isActive = lyrics.synced && idx === activeIndex
                return (
                  <div
                    key={`${idx}-${ln.start_ms ?? 's'}`}
                    ref={isActive ? activeLineRef : null}
                    className={`transition-all duration-500 leading-relaxed ${
                      lyrics.synced
                        ? isActive
                          ? 'text-xl xl:text-2xl font-semibold text-white scale-[1.02] origin-left'
                          : idx < activeIndex
                            ? 'text-sm xl:text-base text-white/35'
                            : 'text-base xl:text-lg text-white/55'
                        : 'text-base xl:text-lg text-white/80'
                    }`}
                  >
                    {ln.text}
                  </div>
                )
              })
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-3 text-white/55">
                <Disc3 className="w-10 h-10 text-sky-300/60" />
                <div className="text-sm">当前曲目暂无内嵌歌词</div>
                <div className="text-xs text-white/40">点击背景任意处或按 Esc 返回战情总览</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
