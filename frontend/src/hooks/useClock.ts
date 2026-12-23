import { useEffect, useMemo, useState } from 'react'

export function useClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const timeStr = useMemo(() => {
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    return `${hh}:${mm}`
  }, [now])

  const dateStr = useMemo(() => {
    const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    return `${now.getMonth() + 1}月${now.getDate()}日 · ${weeks[now.getDay()]}`
  }, [now])

  return { now, timeStr, dateStr }
}
