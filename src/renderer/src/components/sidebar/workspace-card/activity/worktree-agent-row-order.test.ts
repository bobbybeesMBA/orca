import { describe, expect, it } from 'vitest'
import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import { compareWorktreeAgentRows } from './worktree-agent-row-order'

function row(paneKey: string, state: DashboardAgentRow['state'], startedAt: number) {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the comparator reads only these fields
  return {
    paneKey,
    state,
    startedAt,
    entry: { state: state === 'idle' || state === 'unverifiable' ? 'done' : state },
    tab: { sortOrder: 0, createdAt: 0 }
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
})
