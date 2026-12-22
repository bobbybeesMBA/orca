import { afterEach, expect, it } from 'vitest'
import type { BotItemAsk } from '../../shared/bots/bot-item-ask'
import { botItemEventId } from '../../shared/bots/bot-items'
import type { BotItemBotActor, BotItemOwnerActor } from './bot-items-input'
import type { BotItemAnswerPick } from './bot-items-owner-answer'
import { BotItemsStore } from './bot-items-store'

const NOW = 1_800_000_000_000
const BOT: BotItemBotActor = { kind: 'bot', botId: 'bot', chatId: 'home' }
const OWNER: BotItemOwnerActor = { kind: 'owner' }
const YES_NO: BotItemAsk['questions'] = [
  { prompt: 'Merge it?', options: [{ label: 'Merge now' }, { label: 'Wait' }] }
]
const THREE_LINES: BotItemAsk['questions'] = [
  ...YES_NO,
  { prompt: 'Tag a release?', options: [{ label: 'Yes' }, { label: 'No' }] },
  {
    prompt: 'Who reviews?',
    multi: true,
    options: [{ label: 'Ana' }, { label: 'Ben' }, { label: 'Cy' }]
  }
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

it('posts one pick as the quick reply alone and hands the item back to the bot', () => {
  const { store, uid, question } = asking()
  store.ownerAnswer(uid, question, [{ question: 0, options: [0] }], OWNER, NOW)
  expect(store.get(uid)!.status).toBe('working')
  const [comment] = ownerComments(store, uid)
  expect(comment!.actor).toEqual(OWNER)
  expect(comment!.data).toEqual({ text: 'Merge now', answers: botItemEventId(question) })
})

it('joins several picks on a pick-several line as the answer card does', () => {
  const { store, uid, question } = asking([{ ...YES_NO[0]!, multi: true }])
  store.ownerAnswer(uid, question, [{ question: 0, options: [1, 0] }], OWNER, NOW)
  expect(ownerComments(store, uid)[0]!.data).toMatchObject({ text: 'Wait, Merge now' })
})

it('writes one line per answered question and skips the lines left out', () => {
  const { store, uid, question } = asking(THREE_LINES)
  const picks = [
    { question: 2, options: [0, 2] },
    { question: 0, options: [1] }
  ]
  store.ownerAnswer(uid, question, picks, OWNER, NOW)
  expect(store.get(uid)!.status).toBe('working')
  expect(ownerComments(store, uid)[0]!.data).toEqual({
    text: 'Merge it? → Wait\nWho reviews? → Ana, Cy',
    answers: botItemEventId(question),
    skipped: ['Tag a release?']
  })
})

it('posts "PL mode" as the answer', () => {
  const { store, uid, question } = asking(THREE_LINES)
  store.ownerAnswerPlMode(uid, question, OWNER, NOW)
  expect(store.get(uid)!.status).toBe('working')
  expect(ownerComments(store, uid)[0]!.data).toEqual({
    text: 'PL mode',
    answers: botItemEventId(question)
  })
})

it('refuses picks the question cannot make, and posts nothing', () => {
  const { store, uid, question } = asking(THREE_LINES)
  const refused: [BotItemAnswerPick[], RegExp][] = [
    [[], /at least one option/],
    [[{ question: 3, options: [0] }], /has no question 3/],
    [[{ question: 0, options: [2] }], /has no option 2/],
    [[{ question: 0, options: [0, 1] }], /takes one option/],
    [[{ question: 2, options: [1, 1] }], /names an option twice/],
    [[{ question: 2, options: [] }], /Pick an option/],
    [
      [
        { question: 1, options: [0] },
        { question: 1, options: [1] }
      ],
      /picked twice/
    ]
  ]
  for (const [picks, error] of refused) {
    expect(() => store.ownerAnswer(uid, question, picks, OWNER, NOW)).toThrow(error)
  }
  expect(store.get(uid)!.status).toBe('needs_you')
  expect(ownerComments(store, uid)).toEqual([])
})

it('refuses an item that is not in Needs you', () => {
  const { store, uid, question } = asking()
  store.set(uid, { status: 'working' }, BOT, NOW)
  expect(() =>
    store.ownerAnswer(uid, question, [{ question: 0, options: [0] }], OWNER, NOW)
  ).toThrow(/not in Needs you/)
  expect(() => store.ownerAnswerPlMode(uid, question, OWNER, NOW)).toThrow(/not in Needs you/)
})

it('refuses a question the bot has since replaced', () => {
  const { store, uid, question } = asking()
  store.set(uid, { status: 'needs_you', ask: { questions: YES_NO } }, BOT, NOW)
  expect(store.get(uid)!.questionEvent).not.toBe(question)
  expect(() =>
    store.ownerAnswer(uid, question, [{ question: 0, options: [0] }], OWNER, NOW)
  ).toThrow(/not asking that question now/)
  expect(() => store.ownerAnswerPlMode(uid, question, OWNER, NOW)).toThrow(
    /not asking that question now/
  )
})

it('refuses a question already answered, even with the item back in Needs you', () => {
  const { store, uid, question } = asking()
  store.ownerAnswer(uid, question, [{ question: 0, options: [1] }], OWNER, NOW)
  store.set(uid, { status: 'needs_you' }, BOT, NOW)
  expect(() =>
    store.ownerAnswer(uid, question, [{ question: 0, options: [0] }], OWNER, NOW)
  ).toThrow(/not asking that question now/)
  expect(ownerComments(store, uid)).toHaveLength(1)
})
