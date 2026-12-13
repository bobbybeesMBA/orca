import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import {
  clearWorktreeAgentSortModesForTests,
  orderAgentKeysByRecent,
  readWorktreeAgentSortMode,
  setWorktreeAgentSortMode,
  WORKTREE_AGENT_SORT_STORAGE_KEY
} from './worktree-agent-sort-mode'
import { getCompactAgentTimestamp } from './worktree-card-compact-agent-row'

function row(
  paneKey: string,
  state: 'working' | 'done',
  stateStartedAt: number,
  startedAt = 0
): DashboardAgentRow {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the row clock reads only these fields
  return {
    paneKey,
    rowSource: 'live',
    state,
    startedAt,
    entry: { state, stateStartedAt, stateHistory: [] }
  } as unknown as DashboardAgentRow
}

describe('orderAgentKeysByRecent', () => {
  it('puts the newest row first by the same clock as the age label', () => {
    const rows = new Map(
      [
        row('finished-10d', 'done', 100),
        row('started-5d', 'working', 0, 500),
        row('finished-16h', 'done', 900),
        row('finished-1d', 'done', 800)
      ].map((item) => [item.paneKey, item] as const)
    )
    const ordered = orderAgentKeysByRecent([...rows.keys()], (key) => rows.get(key))
    expect(ordered).toEqual(['finished-16h', 'finished-1d', 'started-5d', 'finished-10d'])
    expect(ordered.map((key) => getCompactAgentTimestamp(rows.get(key)!))).toEqual([
      900, 800, 500, 100
    ])
  })

  it('keeps incoming order for ties and puts rows with no time or no row last', () => {
    const rows = new Map(
      [row('a', 'done', 5), row('no-time', 'working', 0), row('b', 'done', 5)].map(
        (item) => [item.paneKey, item] as const
      )
    )
    expect(
      orderAgentKeysByRecent(['no-time', 'missing', 'a', 'b'], (key) => rows.get(key))
    ).toEqual(['a', 'b', 'no-time', 'missing'])
  })

  it('returns the same array when the order does not change', () => {
    const rows = new Map(
      [row('new', 'done', 2), row('old', 'done', 1)].map((item) => [item.paneKey, item] as const)
    )
    const keys = ['new', 'old']
    expect(orderAgentKeysByRecent(keys, (key) => rows.get(key))).toBe(keys)
  })
})

describe('worktree agent sort mode', () => {
  let stored: Record<string, string>

  beforeEach(() => {
    stored = {}
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored[key] ?? null,
      setItem: (key: string, value: string) => {
        stored[key] = value
      }
    })
    clearWorktreeAgentSortModesForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clearWorktreeAgentSortModesForTests()
  })

  it('defaults to the existing order', () => {
    expect(readWorktreeAgentSortMode('repo::projects')).toBe('default')
  })

  it('keeps the choice per workspace across a restart', () => {
    setWorktreeAgentSortMode('repo::projects', undefined, 'recent')
    // A restart drops the in-memory copy; the choice comes back from storage.
    clearWorktreeAgentSortModesForTests()
    expect(readWorktreeAgentSortMode('repo::projects')).toBe('recent')
    expect(readWorktreeAgentSortMode('repo::other')).toBe('default')
    expect(readWorktreeAgentSortMode('repo::projects', 'ssh:box')).toBe('default')
  })

  it('stores only non-default choices', () => {
    setWorktreeAgentSortMode('repo::projects', undefined, 'recent')
    setWorktreeAgentSortMode('repo::projects', undefined, 'default')
    expect(JSON.parse(stored[WORKTREE_AGENT_SORT_STORAGE_KEY] ?? 'null')).toEqual({})
  })

  it('ignores a corrupt stored value', () => {
    stored[WORKTREE_AGENT_SORT_STORAGE_KEY] = '{not json'
    expect(readWorktreeAgentSortMode('repo::projects')).toBe('default')
  })
})
