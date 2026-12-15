import { useEffect, useRef, useState } from 'react'

const DURATION = 700

/** Animates a whole number towards its target. Jumps straight there when reduced motion is on. */
export function useCountUp(target: number): number {
  const [shown, setShown] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    const from = current.current
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / DURATION))
      const value = t === 1 ? target : Math.round(from + (target - from) * (1 - (1 - t) ** 4))
      current.current = value
      setShown(value)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // Frames pause in background tabs: make sure the real number always lands.
    const done = window.setTimeout(() => {
      cancelAnimationFrame(frame)
      current.current = target
      setShown(target)
    }, DURATION + 100)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(done)
    }
  }, [target])
  return shown
}
