import { DashboardData, EmbySession, EmbeddedAppId, EmbeddedAppTarget } from '../types'

export const WEATHER_CN: Record<string, string> = {
  sunny: '晴朗',
  'clear-night': '晴夜',
  partlycloudy: '多云',
  cloudy: '阴天',
  rainy: '有雨',
  pouring: '大雨',
  snowy: '降雪',
  fog: '有雾',
  windy: '大风',
  lightning: '雷电',
}

const EMBEDDED_APP_DEFAULTS: Record<EmbeddedAppId, { title: string; fallbackUrl: string }> = {
  emby: { title: 'Emby 影音库', fallbackUrl: 'http://192.168.1.100:7003' },
  navidrome: { title: 'Navidrome 音乐库', fallbackUrl: 'http://192.168.1.100:7006' },
  spoolman: { title: 'Spoolman 完整管理', fallbackUrl: 'http://192.168.1.100:8010' },
  romm: { title: 'RomM 复古游戏库', fallbackUrl: 'http://192.168.1.100:8012' },
}

export function buildEmbeddedAppTarget(
  app: EmbeddedAppId,
  links?: Partial<DashboardData['links']>,
): EmbeddedAppTarget {
  const meta = EMBEDDED_APP_DEFAULTS[app]
  return {
    title: meta.title,
    url: links?.[app] || meta.fallbackUrl,
  }
}

export function formatDurationMin(mins: number): string {
  if (!mins || mins <= 0) return '0m'
  const h = Math.floor(mins / 60)
  const m = Math.round(mins % 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export function formatSec(sec?: number | null): string {
  if (!sec || sec <= 0) return '0:00'
  const s = Math.floor(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
  return `${m}:${String(r).padStart(2, '0')}`
}

export function formatAudioQuality(suffix?: string | null, bitrate?: number | null): string {
  return [suffix, bitrate ? `${bitrate}k` : ''].filter(Boolean).join(' · ') || 'Hi-Fi'
}

export function computeEmbyPlayback(session: EmbySession, elapsedOffsetSec: number) {
  const positionSec = session.paused
    ? session.position_sec
    : Math.min(session.duration_sec || Infinity, session.position_sec + elapsedOffsetSec)
  const progressPct =
    session.duration_sec > 0
      ? Math.min(100, (positionSec / session.duration_sec) * 100)
      : session.progress_pct || 0
  const remainingSec = Math.max(0, (session.duration_sec || 0) - positionSec)
  return { positionSec, progressPct, remainingSec }
}
