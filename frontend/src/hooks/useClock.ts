import { useEffect, useMemo, useState } from 'react'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function sameDisplayMinute(a: Date, b: Date): boolean {
  return (
    a.getMinutes() === b.getMinutes() &&
    a.getHours() === b.getHours() &&
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear()
  )
}

export function useClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => {
      const next = new Date()
      setNow((prev) => (sameDisplayMinute(prev, next) ? prev : next))
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const timeStr = useMemo(() => {
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
  }, [now])

  const dateStr = useMemo(() => {
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`
  }, [now])

  return { now, timeStr, dateStr }
}
