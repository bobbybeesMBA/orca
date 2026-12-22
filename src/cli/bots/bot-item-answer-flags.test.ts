import { expect, it } from 'vitest'
import { REPEATED_FLAG_SEPARATOR } from '../arguments/args'
import { botItemAnswerFlags } from './bot-item-answer-flags'

const flags = (entries: [string, string | boolean][]) => new Map(entries)

it('reads each --pick as a question line and its options', () => {
  expect(
    botItemAnswerFlags(flags([['pick', ['0:1', '2:0,3'].join(REPEATED_FLAG_SEPARATOR)]]))
  ).toEqual({
    picks: [
      { question: 0, options: [1] },
      { question: 2, options: [0, 3] }
    ]
  })
})

it('reads --pl alone', () => {
  expect(botItemAnswerFlags(flags([['pl', true]]))).toEqual({ pl: true })
})

it('refuses a malformed pick, both forms, and neither', () => {
  for (const pick of ['1', '0:', ':1', '0:1,', 'a:b', '-1:0', '0:1:2']) {
    expect(() => botItemAnswerFlags(flags([['pick', pick]]))).toThrow(/is not <question>:<option>/)
  }
  expect(() =>
    botItemAnswerFlags(
      flags([
        ['pick', '0:1'],
        ['pl', true]
      ])
    )
  ).toThrow(/not both/)
  expect(() => botItemAnswerFlags(flags([]))).toThrow(/at least one option/)
})
