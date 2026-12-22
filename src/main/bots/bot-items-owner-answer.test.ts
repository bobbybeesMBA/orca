import { afterEach, expect, it } from 'vitest'
import type { BotItemAsk } from '../../shared/bots/bot-item-ask'
import { botItemEventId } from '../../shared/bots/bot-items'
import type { BotItemBotActor, BotItemOwnerActor } from './bot-items-input'
import { BotItemsStore } from './bot-items-store'

const NOW = 1_800_000_000_000
const BOT: BotItemBotActor = { kind: 'bot', botId: 'bot', chatId: 'home' }
const OWNER: BotItemOwnerActor = { kind: 'owner' }
const YES_NO: BotItemAsk['questions'] = [
  { prompt: 'Merge it?', options: [{ label: 'Merge now' }, { label: 'Wait' }] }
]

const stores: BotItemsStore[] = []
afterEach(() => stores.splice(0).forEach((store) => store.dispose()))

function asking(questions: BotItemAsk['questions'] = YES_NO) {
  const store = BotItemsStore.open(':memory:')
  stores.push(store)
  const { uid } = store.add(
    {
      ownerBotId: BOT.botId,
      chatId: BOT.chatId,
      source: { kind: 'home', title: null },
      title: 'Ship it',
      status: 'working',
      links: []
    },
    BOT,
    NOW
  )
  store.set(uid, { status: 'needs_you', ask: { questions } }, BOT, NOW)
  return { store, uid, question: store.get(uid)!.questionEvent! }
}

function ownerComments(store: BotItemsStore, uid: string) {
  return store
    .events(uid, 0, 100)
    .filter((event) => event.kind === 'commented' && event.actor.kind === 'owner')
}

it('posts a quick reply as the owner answer and hands the item back to the bot', () => {
  const { store, uid, question } = asking()
  store.ownerAnswer(uid, question, 'Merge now', OWNER, NOW)
  expect(store.get(uid)!.status).toBe('working')
  const [comment] = ownerComments(store, uid)
  expect(comment!.actor).toEqual(OWNER)
  expect(comment!.data).toMatchObject({ text: 'Merge now', answers: botItemEventId(question) })
})

it('takes "PL mode" as the answer', () => {
  const { store, uid, question } = asking()
  store.ownerAnswer(uid, question, 'PL mode', OWNER, NOW)
  expect(ownerComments(store, uid)[0]!.data).toMatchObject({ text: 'PL mode' })
})

it('refuses words that are not one of the question replies, and posts nothing', () => {
  const { store, uid, question } = asking()
  for (const reply of ['merge now', 'Merge now ', 'Ship it anyway', 'pl mode']) {
    expect(() => store.ownerAnswer(uid, question, reply, OWNER, NOW)).toThrow(
      /one of the question's own options/
    )
  }
  expect(store.get(uid)!.status).toBe('needs_you')
  expect(ownerComments(store, uid)).toEqual([])
})

it('refuses an item that is not in Needs you', () => {
  const { store, uid, question } = asking()
  store.set(uid, { status: 'working' }, BOT, NOW)
  expect(() => store.ownerAnswer(uid, question, 'Merge now', OWNER, NOW)).toThrow(
    /not in Needs you/
  )
})

it('refuses a question the bot has since replaced', () => {
  const { store, uid, question } = asking()
  store.set(uid, { status: 'needs_you', ask: { questions: YES_NO } }, BOT, NOW)
  expect(store.get(uid)!.questionEvent).not.toBe(question)
  expect(() => store.ownerAnswer(uid, question, 'Merge now', OWNER, NOW)).toThrow(
    /not asking that question now/
  )
})

it('refuses a question already answered, even with the item back in Needs you', () => {
  const { store, uid, question } = asking()
  store.ownerAnswer(uid, question, 'Wait', OWNER, NOW)
  store.set(uid, { status: 'needs_you' }, BOT, NOW)
  expect(() => store.ownerAnswer(uid, question, 'Merge now', OWNER, NOW)).toThrow(
    /not asking that question now/
  )
  expect(ownerComments(store, uid)).toHaveLength(1)
})

it('refuses a question with several lines or several picks', () => {
  const twoLines: BotItemAsk['questions'] = [
    ...YES_NO,
    { prompt: 'Tag a release?', options: [{ label: 'Yes' }] }
  ]
  const several: BotItemAsk['questions'] = [{ ...YES_NO[0]!, multi: true }]
  for (const questions of [twoLines, several]) {
    const { store, uid, question } = asking(questions)
    expect(() => store.ownerAnswer(uid, question, 'Merge now', OWNER, NOW)).toThrow(/in Orca/)
  }
})
