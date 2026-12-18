// How tall the owner dragged a bot's to-dos, kept in this window's storage per bot. Null is the
// default: as tall as the to-dos, up to 40% of the panel.
import { useCallback, useState } from 'react'

/** The heading and the add row, with the section's padding. */
export const BOT_NOTEPAD_MIN_HEIGHT = 72
/** What the list above keeps: the bot's header and a few rows. */
export const BOT_NOTEPAD_ROOM_ABOVE = 140
const MAX_STORED_HEIGHT = 4000

const storageKey = (botKey: string): string => `orca.bots.notepadHeight.${botKey}`

function readHeight(botKey: string): number | null {
  try {
    const stored = Number(window.localStorage.getItem(storageKey(botKey)))
    return Number.isFinite(stored) && stored > 0
      ? Math.min(MAX_STORED_HEIGHT, Math.max(BOT_NOTEPAD_MIN_HEIGHT, Math.round(stored)))
      : null
  } catch {
    return null
  }
}

export function useBotNotepadHeight(
  botKey: string
): [height: number | null, setHeight: (height: number | null) => void] {
  const [shown, setShown] = useState(() => ({ botKey, height: readHeight(botKey) }))
  // The panel stays mounted from one bot to the next, and each bot has its own height.
  const height = shown.botKey === botKey ? shown.height : readHeight(botKey)
  if (shown.botKey !== botKey) {
    setShown({ botKey, height })
  }
  const setHeight = useCallback(
    (next: number | null): void => {
      setShown({ botKey, height: next })
      try {
        if (next === null) {
          window.localStorage.removeItem(storageKey(botKey))
        } else {
          window.localStorage.setItem(storageKey(botKey), String(Math.round(next)))
        }
      } catch {}
    },
    [botKey]
  )
  return [height, setHeight]
}
