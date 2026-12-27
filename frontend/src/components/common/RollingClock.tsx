import React from 'react'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'

interface RollingClockProps {
  timeStr: string
  className?: string
  colonClassName?: string
}

/**
 * Shared VisionOS mechanical-roller clock (NumberFlow).
 * Used consistently across HeroClock, WallpaperCinemaView, and NightClockView.
 */
export const RollingClock: React.FC<RollingClockProps> = ({
  timeStr,
  className = '',
  colonClassName = 'opacity-80 mx-0.5',
}) => {
  const [hh = 0, mm = 0] = timeStr.split(':').map((x) => Number(x) || 0)

  return (
    <NumberFlowGroup>
      <div className={`inline-flex items-baseline leading-none font-extralight tracking-tight ${className}`}>
        <NumberFlow value={hh} format={{ minimumIntegerDigits: 2 }} />
        <span className={colonClassName}>:</span>
        <NumberFlow value={mm} format={{ minimumIntegerDigits: 2 }} />
      </div>
    </NumberFlowGroup>
  )
}
