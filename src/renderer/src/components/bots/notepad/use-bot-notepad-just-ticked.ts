// The to-dos the owner ticked a moment ago, by key. They stay in their place, struck through, for
// that moment before they are filed under Completed, so a wrong click is unticked where it was made.
import { useCallback, useEffect, useRef, useState } from 'react'

export const BOT_NOTEPAD_TICKED_HOLD_MS = 2_500

const NONE: ReadonlySet<string> = new Set()

export type BotNotepadJustTicked = {
  held: ReadonlySet<string>
  hold: (key: string) => void
  release: (key: string) => void
}

export function useBotNotepadJustTicked(): BotNotepadJustTicked {
  const [held, setHeld] = useState(NONE)
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const release = useCallback((key: string): void => {
    clearTimeout(timers.current.get(key))
    timers.current.delete(key)
    setHeld((current) => {
      if (!current.has(key)) {
        return current
      }
      const next = new Set(current)
      next.delete(key)
      return next
    })
  }, [])

  const hold = useCallback(
    (key: string): void => {
      clearTimeout(timers.current.get(key))
      timers.current.set(
        key,
        setTimeout(() => release(key), BOT_NOTEPAD_TICKED_HOLD_MS)
      )
      setHeld((current) => new Set(current).add(key))
    },
    [release]
  )

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((timer) => clearTimeout(timer))
      pending.clear()
    }
  }, [])

  return { held, hold, release }
}
