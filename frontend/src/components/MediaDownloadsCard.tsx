import React from 'react'
import { ChevronRight, Disc3, Film, Maximize2, Music, Pause } from 'lucide-react'
import { DashboardData, EmbeddedAppTarget } from '../types'
import { formatSec } from '../utils/format'

interface MediaDownloadsCardProps {
  data: DashboardData | null
  elapsedOffsetSec: number
  onOpenApp: (target: EmbeddedAppTarget) => void
  onEnterImmersive: () => void
}

export const MediaDownloadsCard: React.FC<MediaDownloadsCardProps> = ({
  data,
  elapsedOffsetSec,
  onOpenApp,
  onEnterImmersive,
}) => {
  const embySession = data?.emby?.session || null
  const naviPlaying = !!data?.navidrome?.playing

  const openNavidrome = () =>
    onOpenApp({
      title: 'Navidrome 音乐库',
      url: data?.links?.navidrome || 'http://192.168.1.100:7006',
    })

  const openEmby = () =>
    onOpenApp({
      title: 'Emby 影音库',
      url: data?.links?.emby || 'http://192.168.1.100:7003',
    })

  // Smooth local second interpolation for active Emby video playback
  const embyPos = embySession
    ? embySession.paused
      ? embySession.position_sec
      : Math.min(embySession.duration_sec || Infinity, embySession.position_sec + elapsedOffsetSec)
    : 0
  const embyPct =
    embySession && embySession.duration_sec > 0
      ? Math.min(100, (embyPos / embySession.duration_sec) * 100)
      : embySession?.progress_pct || 0

  return (
    <div className="col-span-5 vision-glass rounded-[22px] p-3 xl:p-4 h-full flex flex-col justify-between gap-2">
      {/* Header + Compact qBittorrent Telemetry */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs xl:text-sm font-medium text-white/95">
          {embySession ? (
            <Film className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-emerald-300" />
          ) : (
            <Music className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-sky-300" />
          )}
          <span>
            {embySession ? 'Emby 正在播放' : naviPlaying ? 'Navidrome 正在播放' : '影音与下载'}
          </span>
          {(embySession || naviPlaying) && (
            <button
              type="button"
              onClick={onEnterImmersive}
              title="进入全屏沉浸播放"
              className="px-2 py-0.5 rounded-full bg-white/12 hover:bg-white/22 text-[10px] text-white/90 inline-flex items-center gap-1 transition"
            >
              <Maximize2 className="w-2.5 h-2.5" /> 沉浸屏
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] xl:text-[11px] font-mono text-white/65">
          <span className="text-emerald-300">
            {data?.qbit?.connected ? `${data.qbit.seeding} 种` : 'qBit'}
          </span>
          <span className="text-white/30">·</span>
          <span>
            ↑{data?.qbit?.up_mb?.toFixed(1) ?? '0.0'} ↓{data?.qbit?.dl_mb?.toFixed(1) ?? '0.0'}
          </span>
        </div>
      </div>

      {/* STATE 1: Emby Active Playback (Poster + Title + Device + Live Progress & Duration) */}
      {embySession ? (
        <div className="flex flex-col gap-2 flex-1 justify-between">
          <button
            type="button"
            onClick={openEmby}
            className="vision-pill rounded-2xl p-2.5 flex items-center gap-3 text-left flex-1 overflow-hidden"
          >
            <div className="w-11 h-16 rounded-xl overflow-hidden bg-black/50 border border-white/15 shrink-0 shadow-lg">
              <img
                src={embySession.cover_url}
                alt={embySession.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate text-white">
                  {embySession.title}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 shrink-0 inline-flex items-center gap-1">
                  {embySession.paused && <Pause className="w-2.5 h-2.5" />}
                  {embySession.paused ? '已暂停' : embySession.device}
                </span>
              </div>
              {embySession.subtitle && (
                <div className="text-[11px] text-white/60 truncate">{embySession.subtitle}</div>
              )}
              <div className="pt-0.5 space-y-1">
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-700"
                    style={{ width: `${embyPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-white/65">
                  <span>{formatSec(embyPos)}</span>
                  <span>{formatSec(embySession.duration_sec)}</span>
                </div>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={openNavidrome}
            className="vision-pill rounded-xl px-3 py-1.5 flex items-center justify-between text-[11px]"
          >
            <span className="inline-flex items-center gap-1.5 text-white/80 truncate">
              <Disc3 className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              {naviPlaying
                ? `${data?.navidrome?.title} — ${data?.navidrome?.artist}`
                : 'Navidrome · 未在播放'}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-white/45 shrink-0" />
          </button>
        </div>
      ) : naviPlaying ? (
        /* STATE 2: Navidrome Active Playback (Album Art + Equalizer + Quality + Duration) */
        <div className="flex flex-col gap-2 flex-1 justify-between">
          <button
            type="button"
            onClick={openNavidrome}
            className="vision-pill rounded-2xl p-2.5 flex items-center gap-3 text-left flex-1 overflow-hidden"
          >
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-black/40 border border-white/20 shrink-0 shadow-lg">
              {data?.navidrome?.cover_url ? (
                <img
                  src={data.navidrome.cover_url}
                  alt={data.navidrome.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Disc3 className="w-6 h-6 text-sky-300 animate-spin" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate text-white">
                  {data?.navidrome?.title}
                </span>
                <div className="flex items-end gap-[2px] h-3 shrink-0">
                  <span className="w-[2.5px] h-full bg-sky-300 rounded-full eq-bar-1" />
                  <span className="w-[2.5px] h-full bg-emerald-300 rounded-full eq-bar-2" />
                  <span className="w-[2.5px] h-full bg-sky-300 rounded-full eq-bar-3" />
                </div>
              </div>
              <div className="text-[11px] text-white/65 truncate">
                {data?.navidrome?.artist}
                {data?.navidrome?.album ? ` · ${data.navidrome.album}` : ''}
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-white/65 pt-0.5">
                <span className="px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-200">
                  {[data?.navidrome?.suffix, data?.navidrome?.bitrate ? `${data.navidrome.bitrate}k` : '']
                    .filter(Boolean)
                    .join(' · ') || 'Hi-Fi'}
                </span>
                <span>时长 {formatSec(data?.navidrome?.duration)}</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={openEmby}
            className="vision-pill rounded-xl px-3 py-1.5 flex items-center justify-between text-[11px]"
          >
            <span className="inline-flex items-center gap-1.5 text-white/80 truncate">
              <Film className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              Emby · {data?.emby?.movies ?? 0} 电影 / {data?.emby?.series ?? 0} 剧集
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-white/45 shrink-0" />
          </button>
        </div>
      ) : (
        /* STATE 3: Honest Clean Idle State — Nothing Playing */
        <div className="grid grid-cols-2 gap-2.5 flex-1">
          <button
            type="button"
            onClick={openNavidrome}
            className="vision-pill rounded-2xl p-3 flex flex-col justify-between text-left"
          >
            <div className="flex items-center justify-between w-full">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-300/95">
                <Disc3 className="w-3.5 h-3.5" /> Navidrome
              </span>
              <span className="text-[10px] text-white/40">空闲</span>
            </div>
            <div className="mt-2">
              <div className="text-xs font-medium text-white/80">未在播放</div>
              <div className="text-[10px] text-white/45 mt-0.5">点击打开无损音乐库</div>
            </div>
          </button>

          <button
            type="button"
            onClick={openEmby}
            className="vision-pill rounded-2xl p-3 flex flex-col justify-between text-left"
          >
            <div className="flex items-center justify-between w-full">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300/95">
                <Film className="w-3.5 h-3.5" /> Emby
              </span>
              <span className="text-[10px] text-white/40">空闲</span>
            </div>
            <div className="mt-2">
              <div className="text-xs font-medium text-white/80">未在播放</div>
              <div className="text-[10px] text-white/50 mt-0.5 font-mono">
                {data?.emby?.movies ? `${data.emby.movies}影 · ${data.emby.series ?? 0}剧` : '点击打开影音库'}
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  )
}
