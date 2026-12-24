import { describe, expect, it } from 'vitest'
import { groupBotItems } from './bot-item-groups'
import { botItemTitleRank } from './bot-item-title-rank'
import { makeTestBotItem } from './bot-item.test-fixture'
import type { BotItem } from './bot-items'

const NOW = 1_000_000_000

describe('botItemTitleRank', () => {
  it.each([
    [
      '01 Approve the release note',
      { rank: 1, today: false, title: '01 Approve the release note' }
    ],
    [
      '01 🔴 Approve the release note',
      { rank: 1, today: true, title: '01 Approve the release note' }
    ],
    ['13 🔴Bump the version', { rank: 13, today: true, title: '13 Bump the version' }]
  ])('reads the rank and today mark of %s', (title, expected) => {
    expect(botItemTitleRank(title)).toEqual(expected)
  })

  it.each([
    'Approve the release note',
    '1 Approve the release note',
    '2026 budget',
    '10x the relay',
    '🔴 Approve the release note',
    'Ship 01 🔴 first'
  ])('leaves %s unranked', (title) => {
    expect(botItemTitleRank(title)).toEqual({ rank: null, today: false, title })
  })
})

describe('Needs you order', () => {
  const needsYou = (number: number, title: string, fields: Partial<BotItem> = {}): BotItem =>
    makeTestBotItem(number, { title, status: 'needs_you', lastActivityAt: NOW, ...fields })
  const numbers = (items: readonly BotItem[], group: 'needs_you' | 'working' = 'needs_you') =>
    groupBotItems(items, null, NOW, 'e10')[group].map((item) => item.number)

  it('lists ranked items lowest first, ahead of unranked ones, whatever changed last', () => {
    expect(
      numbers([
        needsYou(1, '13 Clean up stale worktrees'),
        needsYou(2, 'No rank yet', { othersLastEventId: 'e11' }),
        needsYou(3, '02 🔴 Review the menu copy', { lastActivityAt: NOW - 5000 }),
        needsYou(4, '01 Approve the cutover', { lastActivityAt: NOW - 9000 }),
        needsYou(5, '05 Pick an icon', { othersLastEventId: 'e11' })
      ])
    ).toEqual([4, 3, 5, 1, 2])
  })

  it('keeps unseen, then latest, then number among unranked items and equal ranks', () => {
    for (const prefix of ['', '04 ']) {
      expect(
        numbers([
          needsYou(1, `${prefix}Older`, { lastActivityAt: NOW - 5000 }),
          needsYou(2, `${prefix}Same time, lower number`),
          needsYou(3, `${prefix}Same time, higher number`),
          needsYou(4, `${prefix}Unseen`, {
            lastActivityAt: NOW - 9000,
            othersLastEventId: 'e11'
          })
        ])
      ).toEqual([4, 3, 2, 1])
    }
  })

  it('ranks Needs you alone', () => {
    expect(
      numbers(
        [
          makeTestBotItem(1, { title: '01 Older', lastActivityAt: NOW - 5000 }),
          makeTestBotItem(2, { title: '02 Newer', lastActivityAt: NOW })
        ],
        'working'
      )
    ).toEqual([2, 1])
  })
})
