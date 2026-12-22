// The owner's answer from a caller that may make no other owner change (a desk display): picks of the
// open question's own options, posted as one comment the way the app's answer card posts it.
import { botItemQuestionShape, type BotItemQuestionShape } from '../../shared/bots/bot-item-ask'
import { botItemAnswersText } from '../../shared/bots/bot-item-answer-lines'
import { BotItemError } from './bot-item-error'
import type { BotItemOwnerActor, BotItemWriteOutcome } from './bot-items-input'
import { BotItemsOwner } from './bot-items-owner'
import type { BotItemEventRecord } from './bot-items-schema'

/** One question line's picks: the line's index in the ask, then its options' indexes. */
export type BotItemAnswerPick = { question: number; options: readonly number[] }

/** The plain words `--pl` posts: the owner's go to the bot to decide the item itself. Removable on
 *  its own: this constant, ownerAnswerPlMode, the `pl` param and the CLI's --pl flag. */
export const BOT_ITEM_ANSWER_PL_MODE = 'PL mode'

/** Each line's answer as the app's answer card writes it (picked labels joined by ", "), null for a
 *  line left out. Refuses picks the ask's own options can't make. */
function pickedAnswers(
  shape: BotItemQuestionShape,
  picks: readonly BotItemAnswerPick[],
  itemNumber: number
): (string | null)[] {
  if (picks.length === 0) {
    throw new BotItemError('invalid_argument', 'Pick at least one option.')
  }
  const answers = shape.decisions.map((): string | null => null)
  for (const { question, options } of picks) {
    const decision = shape.decisions[question]
    const line = `Item ${itemNumber} question ${question}`
    if (decision === undefined) {
      throw new BotItemError('invalid_argument', `Item ${itemNumber} has no question ${question}.`)
    }
    if (answers[question] !== null) {
      throw new BotItemError('invalid_argument', `${line} is picked twice.`)
    }
    if (options.length === 0) {
      throw new BotItemError('invalid_argument', `Pick an option for ${line.toLowerCase()}.`)
    }
    if (options.length > 1 && decision.multi !== true) {
      throw new BotItemError('invalid_argument', `${line} takes one option.`)
    }
    if (new Set(options).size !== options.length) {
      throw new BotItemError('invalid_argument', `${line} names an option twice.`)
    }
    const labels = options.map((option) => {
      const reply = decision.replies[option]
      if (reply === undefined) {
        throw new BotItemError('invalid_argument', `${line} has no option ${option}.`)
      }
      return reply.label
    })
    answers[question] = labels.join(', ')
  }
  return answers
}

export class BotItemsOwnerAnswers extends BotItemsOwner {
  /** The owner's answer from an answer-only caller: only to the question the item asks now, and only
   *  with that question's own options. Lines left out close as skipped. */
  ownerAnswer(
    uid: string,
    questionEventId: number,
    picks: readonly BotItemAnswerPick[],
    actor: BotItemOwnerActor,
    now = Date.now()
  ): BotItemWriteOutcome {
    return this.transaction(() => {
      const { question, number } = this.askedNow(uid, questionEventId)
      const shape = botItemQuestionShape(question.data)
      const answers = pickedAnswers(shape, picks, number)
      // One question takes the words alone, as a quick reply sends them.
      const text = shape.decisions.length > 1 ? botItemAnswersText(shape, answers) : answers[0]!
      const skipped = answers.flatMap((answer, index) => (answer === null ? [index] : []))
      return this.ownerComment(
        uid,
        text,
        actor,
        [],
        now,
        undefined,
        question.id,
        false,
        [],
        skipped
      )
    })
  }

  /** BOT_ITEM_ANSWER_PL_MODE as the answer to the question the item asks now. */
  ownerAnswerPlMode(
    uid: string,
    questionEventId: number,
    actor: BotItemOwnerActor,
    now = Date.now()
  ): BotItemWriteOutcome {
    return this.transaction(() => {
      const { question } = this.askedNow(uid, questionEventId)
      return this.ownerComment(uid, BOT_ITEM_ANSWER_PL_MODE, actor, [], now, undefined, question.id)
    })
  }

  /** The bot's question the item waits on in Needs you, when it is the one named. */
  private askedNow(
    uid: string,
    questionEventId: number
  ): { question: BotItemEventRecord; number: number } {
    const item = this.requireItem(uid)
    if (item.status !== 'needs_you') {
      throw new BotItemError('item_changed', `Item ${item.number} is not in Needs you.`)
    }
    // An answer clears the item's question, so one answered or replaced is refused here.
    const question = item.questionEvent === null ? null : this.botQuestion(item.questionEvent)
    if (question === null || question.id !== questionEventId) {
      throw new BotItemError(
        'item_changed',
        `Item ${item.number} is not asking that question now. Read it again.`
      )
    }
    return { question, number: item.number }
  }
}
