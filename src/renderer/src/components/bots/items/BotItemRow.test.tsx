// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { makeTestBotItem } from '../../../../../shared/bots/bot-item.test-fixture'
import type { BotItemStatus } from '../../../../../shared/bots/bot-items'
import { BotItemRow } from './BotItemRow'

afterEach(cleanup)

function show(title: string, status: BotItemStatus, snoozed = false): HTMLElement {
  render(
    <TooltipProvider>
      <BotItemRow
        item={makeTestBotItem(7, { title, status })}
        stale={false}
        snoozed={snoozed}
        snoozing={{ snooze: () => {}, pick: () => {}, dialog: null }}
        unseen={false}
        selected={false}
        selecting={false}
        now={0}
        onSelect={() => {}}
        onAction={() => {}}
      />
    </TooltipProvider>
  )
  return screen.getByRole('listitem')
}

it('marks a Needs you row for today by color and words, without the emoji', () => {
  const row = show('01 🔴 Approve the release note', 'needs_you')
  expect(row.hasAttribute('data-bot-item-today')).toBe(true)
  expect(row.textContent).toContain('01 Approve the release note')
  expect(row.textContent).toContain('Needs action today')
  expect(row.innerHTML).not.toContain('🔴')
})

it('leaves a ranked row without the mark plain', () => {
  const row = show('02 Pick an icon', 'needs_you')
  expect(row.hasAttribute('data-bot-item-today')).toBe(false)
  expect(row.textContent).toContain('02 Pick an icon')
  expect(row.textContent).not.toContain('Needs action today')
})

it('keeps the title as written where no color shows it', () => {
  for (const [status, snoozed] of [
    ['done', false],
    ['needs_you', true]
  ] as const) {
    const row = show('01 🔴 Approve the release note', status, snoozed)
    expect(row.hasAttribute('data-bot-item-today')).toBe(false)
    expect(row.textContent).toContain('01 🔴 Approve the release note')
    cleanup()
  }
})
