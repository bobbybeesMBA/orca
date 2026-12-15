import { useCallback, useSyncExternalStore } from 'react'
import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import {
  composeWorktreeHostIdentity,
  type HostScopedWorktreeKey
} from '../../../../../../shared/worktree/host-qualified-identity'
import { getCompactAgentTimestamp } from './worktree-card-compact-agent-row'

/** `default` keeps the projection's order; `recent` puts the newest row activity first. */
export type WorktreeAgentSortMode = 'default' | 'recent'

export const WORKTREE_AGENT_SORT_STORAGE_KEY = 'orca.sidebar.agentSortByWorkspace.v1'
export const MAX_STORED_WORKTREE_AGENT_SORTS = 512

// Only non-default choices are stored, keyed per host so local and remote copies sort separately.
let sortByKey: Map<HostScopedWorktreeKey, WorktreeAgentSortMode> | null = null
const sortListeners = new Map<HostScopedWorktreeKey, Set<() => void>>()

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function loadSorts(): Map<HostScopedWorktreeKey, WorktreeAgentSortMode> {
  if (sortByKey) {
    return sortByKey
  }
  sortByKey = new Map()
  try {
    const stored: unknown = JSON.parse(storage()?.getItem(WORKTREE_AGENT_SORT_STORAGE_KEY) ?? '{}')
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      for (const [key, mode] of Object.entries(stored)) {
        if (mode === 'recent') {
          sortByKey.set(key as HostScopedWorktreeKey, mode)
        }
      }
    }
  } catch {
    // A corrupt entry falls back to the default order everywhere.
  }
  return sortByKey
}

function saveSorts(sorts: Map<HostScopedWorktreeKey, WorktreeAgentSortMode>): void {
  try {
    storage()?.setItem(WORKTREE_AGENT_SORT_STORAGE_KEY, JSON.stringify(Object.fromEntries(sorts)))
  } catch {
    // Storage can be full or unavailable; the choice still holds for this session.
  }
}

function sortKey(
  worktreeId: string,
  executionHostId: ExecutionHostId | undefined
): HostScopedWorktreeKey {
  return composeWorktreeHostIdentity(executionHostId ?? 'local', worktreeId)
}

export function readWorktreeAgentSortMode(
  worktreeId: string,
  executionHostId?: ExecutionHostId
): WorktreeAgentSortMode {
  return loadSorts().get(sortKey(worktreeId, executionHostId)) ?? 'default'
}

export function setWorktreeAgentSortMode(
  worktreeId: string,
  executionHostId: ExecutionHostId | undefined,
  mode: WorktreeAgentSortMode
): void {
  const key = sortKey(worktreeId, executionHostId)
  const sorts = loadSorts()
  if ((sorts.get(key) ?? 'default') === mode) {
    return
  }
  // Re-insert to refresh recency, then trim the oldest choices past the cap.
  sorts.delete(key)
  if (mode !== 'default') {
    sorts.set(key, mode)
  }
  while (sorts.size > MAX_STORED_WORKTREE_AGENT_SORTS) {
    const oldest = sorts.keys().next().value
    if (oldest === undefined) {
      break
    }
    sorts.delete(oldest)
  }
  saveSorts(sorts)
  for (const listener of sortListeners.get(key) ?? []) {
    listener()
  }
}

function subscribeSort(key: HostScopedWorktreeKey, listener: () => void): () => void {
  let listeners = sortListeners.get(key)
  if (!listeners) {
    listeners = new Set()
    sortListeners.set(key, listeners)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      sortListeners.delete(key)
    }
  }
}

/** The workspace card's agent sort choice, kept across restarts in local storage. */
export function useWorktreeAgentSortMode(
  worktreeId: string,
  executionHostId: ExecutionHostId | undefined
): [WorktreeAgentSortMode, (mode: WorktreeAgentSortMode) => void] {
  const key = sortKey(worktreeId, executionHostId)
  const subscribe = useCallback((listener: () => void) => subscribeSort(key, listener), [key])
  const getSnapshot = useCallback(() => loadSorts().get(key) ?? 'default', [key])
  const mode = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const setMode = useCallback(
    (next: WorktreeAgentSortMode) => setWorktreeAgentSortMode(worktreeId, executionHostId, next),
    [worktreeId, executionHostId]
  )
  return [mode, setMode]
}

/**
 * Newest activity first, timed by the same clock as the row's short age label (when it finished,
 * else when it started). Rows with no time go last; ties keep the incoming order.
 */
export function orderAgentKeysByRecent(
  keys: readonly string[],
  rowOf: (key: string) => DashboardAgentRow | undefined
): readonly string[] {
  const timed = keys.map((key, index) => {
    const row = rowOf(key)
    const at = row ? getCompactAgentTimestamp(row) : null
    return { key, index, at: at ?? Number.NEGATIVE_INFINITY }
  })
  timed.sort((a, b) => (a.at === b.at ? a.index - b.index : b.at - a.at))
  return timed.every((item, index) => item.index === index) ? keys : timed.map((item) => item.key)
}

export function clearWorktreeAgentSortModesForTests(): void {
  sortByKey = null
  sortListeners.clear()
}
