// `orca bot item answer`: the owner's answer to one open Needs you question, from a caller that may
// make no other owner change (a desk display). The store decides what it takes.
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
    const { botItems } = context.runtime
    const store = botItems.store()
    const item = await resolveItem(store, params.item)
    const { eventId } = await store.ownerAnswer(item.uid, questionEventId, params.reply, actor)
    botItems.changed([item])
    void botItems
      .sendOwedMail()
      .catch((error: unknown) => console.warn('[bots] items: mailing an answer failed', error))
    return { eventId: eventId === null ? null : botItemEventId(eventId) }
  }
})
