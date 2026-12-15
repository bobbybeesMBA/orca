import React, { useCallback, useMemo } from 'react'
import { ArrowDownUp } from 'lucide-react'
import { useAppStateValue } from '@/store/retained-views/app-state-view'
import { recomputeOn } from '@/lib/recompute-on'
import { useAgentPresentation } from './useWorktreeAgentRows'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import {
  orderAgentKeysByRecent,
  useWorktreeAgentSortMode,
  type WorktreeAgentSortMode
} from './worktree-agent-sort-mode'

export type SortedAgentRoots = {
  roots: readonly string[]
  mode: WorktreeAgentSortMode
  setMode: (mode: WorktreeAgentSortMode) => void
}

/** The card's root agent keys in its saved order (`default` returns them untouched), with the picker state. */
export function useSortedAgentRoots(
  worktreeId: string,
  executionHostId: ExecutionHostId | undefined,
  roots: readonly string[]
): SortedAgentRoots {
  const [mode, setMode] = useWorktreeAgentSortMode(worktreeId, executionHostId)
  const projection = useAppStateValue((s) => s.agentStatusByPaneKey.projection)
  // The workspace revision moves with any of its rows, so a finished turn re-sorts the list.
  // Only the recent order listens, so the default order adds no re-render per status write.
  const revision = useAgentPresentation(
    `list\0${worktreeId}`,
    useCallback((p) => p.revision(worktreeId), [worktreeId]),
    mode === 'recent'
  )
  const ordered = useMemo(
    () =>
      recomputeOn([revision], () =>
        mode === 'recent' ? orderAgentKeysByRecent(roots, (key) => projection.row(key)) : roots
      ),
    [revision, mode, roots, projection]
  )
  return { roots: ordered, mode, setMode }
}

function isSortMode(value: string): value is WorktreeAgentSortMode {
  return value === 'default' || value === 'recent'
}

/** The agent list header with the sort picker on its right while the list is open. */
export function AgentListSortHeader({
  sort,
  showSort,
  children
}: {
  sort: SortedAgentRoots
  showSort: boolean
  children: React.ReactNode
}): React.JSX.Element {
  // The wrapper stays mounted either way, so toggling the list never remounts the summary button.
  return (
    <div className="flex min-w-0 items-center">
      <div className="min-w-0 flex-1">{children}</div>
      {showSort ? <WorktreeAgentSortMenu mode={sort.mode} onModeChange={sort.setMode} /> : null}
    </div>
  )
}

/** Small sort picker on the right of an expanded agent list header. */
export function WorktreeAgentSortMenu({
  mode,
  onModeChange
}: {
  mode: WorktreeAgentSortMode
  onModeChange: (mode: WorktreeAgentSortMode) => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = t('sidebar.agentSort.label', 'Sort agents')
  const recentLabel = t('sidebar.agentSort.recent', 'Recent')
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          draggable={false}
          className={cn(
            'flex h-6 shrink-0 items-center gap-1 rounded-sm px-1 text-[10px] leading-none text-muted-foreground',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-worktree-sidebar-ring',
            'hover:bg-worktree-sidebar-accent/55 dark:hover:bg-worktree-sidebar-foreground/[0.035]',
            mode === 'recent' && 'text-foreground/80'
          )}
          title={label}
          aria-label={mode === 'recent' ? `${label}: ${recentLabel}` : label}
        >
          <ArrowDownUp className="size-3" aria-hidden />
          {mode === 'recent' ? <span>{recentLabel}</span> : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(value) => {
            if (isSortMode(value)) {
              onModeChange(value)
            }
          }}
        >
          <DropdownMenuRadioItem value="default">
            {t('sidebar.agentSort.default', 'Default order')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="recent">
            {t('sidebar.agentSort.recentActivity', 'Recent activity first')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
