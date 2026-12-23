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
