// The owner's answer from a caller that may make no other owner change (a desk display): one of the
// open question's own quick replies, posted as the app posts a quick reply.
import { botItemQuestionShape } from '../../shared/bots/bot-item-ask'
import { BotItemError } from './bot-item-error'
import type { BotItemOwnerActor, BotItemWriteOutcome } from './bot-items-input'
import { BotItemsOwner } from './bot-items-owner'

/** The one reply it may send besides the question's own: the owner's go to the bot to decide the
 *  item itself. */
export const BOT_ITEM_ANSWER_OWNER_DECIDES = 'PL mode'

export class BotItemsOwnerAnswers extends BotItemsOwner {
  /** The owner's answer from an answer-only caller (a desk display): only to the open question it
   *  names, which must have one line, and only with one of that line's own quick replies or
   *  BOT_ITEM_ANSWER_OWNER_DECIDES. It posts as the app's quick reply does. */
  ownerAnswer(
    uid: string,
    questionEventId: number,
    reply: string,
    actor: BotItemOwnerActor,
    now = Date.now()
  ): BotItemWriteOutcome {
    return this.transaction(() => {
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
      const { decisions } = botItemQuestionShape(question.data)
      const [decision] = decisions
      if (decisions.length !== 1 || decision.multi) {
        throw new BotItemError('invalid_argument', `Answer item ${item.number} in Orca.`)
      }
      if (
        reply !== BOT_ITEM_ANSWER_OWNER_DECIDES &&
        !decision.replies.some((option) => option.label === reply)
      ) {
        throw new BotItemError(
          'invalid_argument',
          `Reply with one of the question's own options or "${BOT_ITEM_ANSWER_OWNER_DECIDES}".`
        )
      }
      return this.ownerComment(uid, reply, actor, [], now, undefined, question.id)
    })
  }
}
