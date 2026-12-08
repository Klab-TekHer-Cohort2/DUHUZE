import { useCallback, useEffect, useRef, useState } from 'react'

export type DemoCallStatus = 'idle' | 'connecting' | 'active' | 'ended'

export function useCallDemo() {
  const [status, setStatus] = useState<DemoCallStatus>('idle')
  const [revealed, setRevealed] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const timeouts = useRef<number[]>([])
  const interval = useRef<number | null>(null)

  const clearTimers = useCallback(() => {
    timeouts.current.forEach((timer) => window.clearTimeout(timer))
    timeouts.current = []
    if (interval.current !== null) {
      window.clearInterval(interval.current)
      interval.current = null
    }
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const start = useCallback(() => {
    clearTimers()
    setStatus('connecting')
    setRevealed(0)
    setElapsed(0)

    timeouts.current.push(
      window.setTimeout(() => {
        setStatus('active')
        interval.current = window.setInterval(() => {
          setElapsed((value) => value + 1)
        }, 1000)
      }, 700),
    )
    timeouts.current.push(window.setTimeout(() => setRevealed(1), 1400))
    timeouts.current.push(window.setTimeout(() => setRevealed(2), 3200))
    timeouts.current.push(window.setTimeout(() => setRevealed(3), 5200))
  }, [clearTimers])

  const end = useCallback(() => {
    clearTimers()
    setStatus('ended')
  }, [clearTimers])

  const reset = useCallback(() => {
    clearTimers()
    setStatus('idle')
    setRevealed(0)
    setElapsed(0)
  }, [clearTimers])

  return { status, revealed, elapsed, start, end, reset }
}
