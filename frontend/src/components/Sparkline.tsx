import { ui } from '../strings'
import React, { useId } from 'react'

interface SparklineProps {
  points: { rx: number; tx: number }[]
}

function sanitizeMetric(val: number): number {
  return Number.isFinite(val) && val > 0 ? val : 0
}

export const Sparkline: React.FC<SparklineProps> = ({ points }) => {
  const gradId = useId()
  const w = 180
  const h = 42
  if (points.length < 2) {
    return <div className="flex h-10 items-center justify-center text-xs text-white/75">{ui.trafficWaiting}</div>
  }
  const data = points.map((pt) => ({
    rx: sanitizeMetric(pt.rx),
    tx: sanitizeMetric(pt.tx),
  }))

  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.rx, d.tx)))

  const buildPath = (key: 'rx' | 'tx') => {
    return data
      .map((pt, i) => {
        const x = (i / (data.length - 1)) * w
        const y = h - 4 - (pt[key] / maxVal) * (h - 10)
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  }

  const rxPath = buildPath('rx')
  const txPath = buildPath('tx')
  const rxArea = `${rxPath} L${w},${h} L0,${h} Z`

  return (
    <svg role="img" aria-label={ui.trafficTrend} viewBox={`0 0 ${w} ${h}`} className="w-full h-10 overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={rxArea} fill={`url(#${gradId})`} />
      <path
        d={rxPath}
        fill="none"
        stroke="#38bdf8"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={txPath}
        fill="none"
        stroke="#34d399"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="4 2"
      />
    </svg>
  )
}
