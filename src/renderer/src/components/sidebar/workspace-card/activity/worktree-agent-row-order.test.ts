import { describe, expect, it } from 'vitest'
import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import { chatTopicColor } from '../../../../../../shared/chat-topic-color'
import { compareWorktreeAgentRows } from './worktree-agent-row-order'

function row(
  paneKey: string,
  state: DashboardAgentRow['state'],
  startedAt: number,
  color: string | null = null
) {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the comparator reads only these fields
  return {
    paneKey,
    state,
    startedAt,
    entry: { state: state === 'idle' || state === 'unverifiable' ? 'done' : state },
    tab: { sortOrder: 0, createdAt: 0, color }
  } as unknown as DashboardAgentRow
}

describe('compareWorktreeAgentRows', () => {
  it('puts rows that need the user first and keeps start order otherwise', () => {
    const rows = [
      row('working-old', 'working', 1),
      row('done', 'done', 2),
      row('question', 'waiting', 3),
      row('working-new', 'working', 4),
      row('permission', 'blocked', 5)
    ]
    expect(rows.sort(compareWorktreeAgentRows).map((item) => item.paneKey)).toEqual([
      'question',
      'permission',
      'working-old',
      'done',
      'working-new'
    ])
  })

  it('groups rows by topic color, then keeps start order inside a group', () => {
    const yellow = chatTopicColor('pollenpal', 'a')
    const blue = chatTopicColor('school', 'a')
    const other = chatTopicColor('personal', 'a')
    const rows = [
      row('none', 'working', 1),
      row('personal', 'working', 2, other),
      row('school-new', 'working', 6, blue),
      row('pollenpal-new', 'done', 5, chatTopicColor('pollenpal', 'b')),
      row('gray', 'working', 3, '#737373'),
      row('school-old', 'done', 4, chatTopicColor('school', 'b')),
      row('pollenpal-old', 'working', 0, yellow),
      row('question', 'waiting', 9, blue)
    ]
    expect(rows.sort(compareWorktreeAgentRows).map((item) => item.paneKey)).toEqual([
      'question',
      'pollenpal-old',
      'pollenpal-new',
      'school-old',
      'school-new',
      'personal',
      'gray',
      'none'
    ])
  })
})
