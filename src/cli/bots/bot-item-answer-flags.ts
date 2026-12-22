// `orca bot item answer` picks: --pick <question>:<option>[,<option>...], repeated per question line,
// indexes from 0 as `orca bot item list --json` lists them. --pl answers with "PL mode" instead.
import { RuntimeClientError } from '../runtime/connection/types'
import { getRepeatedStringFlag } from '../arguments/flags'

export type BotItemAnswerFlags =
  | { picks: { question: number; options: number[] }[] }
  // Removable with BOT_ITEM_ANSWER_PL_MODE (src/main/bots/bot-items-owner-answer.ts).
  | { pl: true }

const PICK = /^(\d+):(\d+(?:,\d+)*)$/

function pickOf(raw: string): { question: number; options: number[] } {
  const match = PICK.exec(raw.trim())
  if (!match) {
    throw new RuntimeClientError(
      'invalid_argument',
      `--pick ${raw} is not <question>:<option>[,<option>...], such as --pick 0:1 or --pick 2:0,3.`
    )
  }
  return { question: Number(match[1]), options: match[2]!.split(',').map(Number) }
}

export function botItemAnswerFlags(flags: Map<string, string | boolean>): BotItemAnswerFlags {
  const picks = getRepeatedStringFlag(flags, 'pick').map(pickOf)
  const pl = flags.has('pl')
  if (pl && picks.length > 0) {
    throw new RuntimeClientError('invalid_argument', 'Give --pick or --pl, not both.')
  }
  if (pl) {
    return { pl: true }
  }
  if (picks.length === 0) {
    throw new RuntimeClientError('invalid_argument', 'Pick at least one option with --pick.')
  }
  return { picks }
}
