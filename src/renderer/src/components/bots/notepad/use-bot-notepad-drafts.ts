// What the owner is typing in a bot's notepad, kept in this window's storage until it is saved, so a
// restart mid-word loses nothing and the bot never reads half a to-do.
import { useCallback, useRef, useState } from 'react'
import type { BotTodoRef } from '../../../../../shared/bots/bot-notepad'

export type BotNotepadDrafts = {
  adding: string
  editing: { todo: BotTodoRef; draft: string } | null
}

const EMPTY: BotNotepadDrafts = { adding: '', editing: null }

const storageKey = (botKey: string): string => `orca.bots.notepadDrafts.${botKey}`

function readDrafts(botKey: string): BotNotepadDrafts {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey(botKey)) ?? 'null')
    if (typeof stored !== 'object' || stored === null) {
      return EMPTY
    }
    const adding = 'adding' in stored && typeof stored.adding === 'string' ? stored.adding : ''
    const editing = 'editing' in stored ? stored.editing : null
    if (
      typeof editing !== 'object' ||
      editing === null ||
      !('draft' in editing) ||
      typeof editing.draft !== 'string' ||
      !('todo' in editing) ||
      typeof editing.todo !== 'object' ||
      editing.todo === null ||
      !('text' in editing.todo) ||
      typeof editing.todo.text !== 'string' ||
      !('nth' in editing.todo) ||
      typeof editing.todo.nth !== 'number'
    ) {
      return { adding, editing: null }
    }
    return {
      adding,
      editing: {
        todo: { text: editing.todo.text, nth: editing.todo.nth },
        draft: editing.draft
      }
    }
  } catch {
    return EMPTY
  }
}

function storeDrafts(botKey: string, drafts: BotNotepadDrafts): void {
  try {
    if (drafts.adding || drafts.editing) {
      window.localStorage.setItem(storageKey(botKey), JSON.stringify(drafts))
    } else {
      window.localStorage.removeItem(storageKey(botKey))
    }
  } catch {}
}

/** `latest` is current inside one event, where the rendered drafts are not (a blur after Enter). */
export function useBotNotepadDrafts(botKey: string): {
  drafts: BotNotepadDrafts
  latest: () => BotNotepadDrafts
  update: (change: Partial<BotNotepadDrafts>) => void
} {
  const [drafts, setDrafts] = useState(() => readDrafts(botKey))
  const current = useRef(drafts)
  const latest = useCallback(() => current.current, [])
  const update = useCallback(
    (change: Partial<BotNotepadDrafts>): void => {
      current.current = { ...current.current, ...change }
      storeDrafts(botKey, current.current)
      setDrafts(current.current)
    },
    [botKey]
  )
  return { drafts, latest, update }
}
