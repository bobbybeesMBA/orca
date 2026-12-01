import { useAppStore } from '@/store'
import { getStructuredAgentSessionTabsByPaneKey } from '@/components/native-chat/session/status/structured-agent-session-tabs'
import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import { normalizeRepoBadgeColor } from '../../../../shared/repository/appearance/repo-badge-color'
import { readableTextColorOn } from '../../../../shared/chat-topic-color'
import {
  getSidebarSurfaceProps,
  type ProjectSidebarSurfaceProps
} from './project-sidebar-surface-style'

/** Paints a sidebar row with its tab's color, with black or white text chosen for contrast. */
export function getTabColorRowSurfaceProps(
  color: string | null | undefined
): ProjectSidebarSurfaceProps {
  const background = normalizeRepoBadgeColor(color)
  const textColor = readableTextColorOn(background)
  return getSidebarSurfaceProps(background && textColor ? { background, textColor } : undefined)
}

/** A chat row's terminal tab is synthetic and colorless, so its color is read from the chat tab. */
export function useAgentRowTabColor(agent: DashboardAgentRow): string | null {
  return useAppStore((state) =>
    agent.rowSource === 'subagent'
      ? null
      : (getStructuredAgentSessionTabsByPaneKey(state.unifiedTabsByWorktree).get(agent.paneKey)
          ?.color ??
        agent.tab.color ??
        null)
  )
}

export function useTabColor(worktreeId: string, tabId: string): string | null {
  return useAppStore(
    (state) =>
      state.unifiedTabsByWorktree[worktreeId]?.find((tab) => tab.id === tabId)?.color ?? null
  )
}
