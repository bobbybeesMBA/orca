// The owner's to-dos in a bot's home file, followed as the bot edits them. A change is made to the text
// on disk as it is then, and made again if another write lands first.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { installWindowVisibilityInterval } from '@/lib/window-activity/window-visibility-interval'
import {
  BOT_NOTEPAD_FILE,
  readBotTodos,
  withBotTodoChange,
  type BotTodo,
  type BotTodoChange
} from '../../../../../shared/bots/bot-notepad'
import { getDiskBaselineSignature } from '../../../../../shared/file-write/disk-baseline-signature'
import { botHomeKey, writeBotHomeFile, type BotHome } from '../../settings/bots/bot-home-files'
import { readBotHomeText, useStableBotHome } from '../../settings/bots/use-bot-home-file'

const FOLLOW_MS = 5_000
const WRITE_ATTEMPTS = 5
const EMPTY_RECHECK_MS = 100

// Each home's changes in order, outliving the panel that asked for them.
const changes = new Map<string, Promise<unknown>>()

/** The notepad's text. A file being saved reads as empty for a moment, so empty is read twice. */
async function readNotepad(home: BotHome): Promise<string> {
  const text = await readBotHomeText(home, BOT_NOTEPAD_FILE)
  if (text !== '') {
    return text
  }
  await new Promise((resolve) => setTimeout(resolve, EMPTY_RECHECK_MS))
  return readBotHomeText(home, BOT_NOTEPAD_FILE)
}

async function changeOnDisk(home: BotHome, change: BotTodoChange): Promise<string> {
  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
    const base = await readNotepad(home)
    const next = withBotTodoChange(base, change)
    if (next === base) {
      return base
    }
    const result = await writeBotHomeFile(home, BOT_NOTEPAD_FILE, next, {
      expectedSignature: getDiskBaselineSignature(base),
      allowMissing: base === ''
    })
    if (result.ok) {
      return next
    }
  }
  throw new Error(
    translate('bots.notepad.busy', '{{file}} kept changing. Try again.', { file: BOT_NOTEPAD_FILE })
  )
}

function queueChange(home: BotHome, change: BotTodoChange): Promise<string> {
  const key = botHomeKey(home)
  const run = (changes.get(key) ?? Promise.resolve()).then(() => changeOnDisk(home, change))
  const settled = run.catch(() => undefined)
  changes.set(key, settled)
  void settled.then(() => changes.get(key) === settled && changes.delete(key))
  return run
}

export type BotNotepad = {
  /** Null until the first read. */
  todos: readonly BotTodo[] | null
  readFailed: boolean
  refresh: () => void
  /** Shows at once; false when it couldn't be saved. */
  change: (change: BotTodoChange) => Promise<boolean>
}

export function useBotNotepad(listedHome: BotHome, offline: boolean): BotNotepad {
  const home = useStableBotHome(listedHome)
  const [disk, setDisk] = useState<string | null>(null)
  const [pending, setPending] = useState<readonly BotTodoChange[]>([])
  const [readFailed, setReadFailed] = useState(false)
  // Bumped by every read and change, so a read that overlaps a save never shows over it.
  const generation = useRef(0)
  const unsaved = useRef(0)

  const refresh = useCallback(() => {
    if (unsaved.current > 0) {
      return
    }
    const startedAt = ++generation.current
    readNotepad(home).then(
      (text) => {
        if (startedAt === generation.current) {
          setDisk(text)
          setReadFailed(false)
        }
      },
      () => startedAt === generation.current && setReadFailed(true)
    )
  }, [home])

  useEffect(
    () =>
      offline
        ? undefined
        : installWindowVisibilityInterval({
            run: refresh,
            intervalMs: FOLLOW_MS,
            slowWhileUnfocused: true
          }),
    [refresh, offline]
  )

  const change = useCallback(
    async (asked: BotTodoChange): Promise<boolean> => {
      generation.current += 1
      unsaved.current += 1
      setPending((current) => [...current, asked])
      // With the new text in one update, so a to-do never shows both saved and still saving.
      const settle = (): void => {
        generation.current += 1
        unsaved.current -= 1
        setPending((current) => current.filter((entry) => entry !== asked))
      }
      try {
        const saved = await queueChange(home, asked)
        setDisk(saved)
        settle()
        return true
      } catch (error) {
        settle()
        toast.error(translate('settings.bots.fileSaveFailed', "Couldn't save the file"), {
          description: error instanceof Error ? error.message : String(error)
        })
        return false
      }
    },
    [home]
  )

  const todos = useMemo(
    () => (disk === null ? null : readBotTodos(pending.reduce(withBotTodoChange, disk))),
    [disk, pending]
  )
  return { todos, readFailed, refresh, change }
}
