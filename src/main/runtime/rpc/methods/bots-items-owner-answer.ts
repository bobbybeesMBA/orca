// `orca bot item answer`: the owner's picks on the question a Needs you item asks now, from a caller
// that may make no other owner change (a desk display). The store decides what it takes.
import { botItemEventId, parseBotItemEventId } from '../../../../shared/bots/bot-items'
import { BotItemsOwnerAnswer } from '../../../../shared/rpc-contract/bots-items-params'
import { BotItemError } from '../../../bots/bot-item-error'
import { defineMethod } from '../core'
import { botItemAnswerActor } from './bots-caller-gates'
import { resolveItem } from './bots-items-write-support'

export const BOT_ITEM_OWNER_ANSWER_METHOD = defineMethod({
  name: 'bots.items.owner.answer',
  permission: 'workspace',
  params: BotItemsOwnerAnswer,
  handler: async (params, context) => {
    const actor = botItemAnswerActor(context, params)
    const questionEventId = parseBotItemEventId(params.questionId)
    if (questionEventId === null) {
      throw new BotItemError('invalid_argument', 'Name the question by its event id.')
    }
    if (params.pl === true && params.picks !== undefined) {
      throw new BotItemError('invalid_argument', 'Answer with picks or PL mode, not both.')
    }
    const { botItems } = context.runtime
    const store = botItems.store()
    const item = await resolveItem(store, params.item)
    const { eventId } =
      params.pl === true
        ? await store.ownerAnswerPlMode(item.uid, questionEventId, actor)
        : await store.ownerAnswer(item.uid, questionEventId, params.picks ?? [], actor)
    botItems.changed([item])
    void botItems
      .sendOwedMail()
      .catch((error: unknown) => console.warn('[bots] items: mailing an answer failed', error))
    return { eventId: eventId === null ? null : botItemEventId(eventId) }
  }
})
