import React from 'react'

interface SparklineProps {
  points: { rx: number; tx: number }[]
}

export const Sparkline: React.FC<SparklineProps> = ({ points }) => {
  const w = 180
  const h = 42
  const data =
    points && points.length > 1
      ? points
      : [
          { rx: 0.4, tx: 0.2 },
          { rx: 0.6, tx: 0.25 },
          { rx: 0.45, tx: 0.3 },
          { rx: 0.8, tx: 0.35 },
          { rx: 0.55, tx: 0.22 },
          { rx: 0.7, tx: 0.3 },
        ]

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.rx, d.tx)),
  )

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
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-10 overflow-visible">
      <defs>
        <linearGradient id="rxGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={rxArea} fill="url(#rxGrad)" />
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
        strokeOpacity="0.88"
      />
    </svg>
  )
}
