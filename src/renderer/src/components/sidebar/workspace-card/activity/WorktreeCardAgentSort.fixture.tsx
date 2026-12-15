import { useAppStore } from '@/store'
import { acceptedAgentStatuses } from '@/store/slices/agent-status/status-ownership/accepted-agent-statuses'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import WorktreeCardAgents from './WorktreeCardAgents'
import { clearWorktreeAgentExpansionStateForTests } from './worktree-card-agents-expansion-state'
import {
  clearWorktreeAgentSortModesForTests,
  setWorktreeAgentSortMode,
  type WorktreeAgentSortMode
} from './worktree-agent-sort-mode'
import type { AgentStatusEntry } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import type { TerminalTab } from '../../../../../../shared/workspace-layout/terminal-tab-types'

const now = Date.now()
const HOUR = 3_600_000
const DAY = 24 * HOUR
const LEAF = '11111111-1111-4111-8111-111111111111'
const WORKTREE = 'fixture-agent-sort'

// Made-up titles, listed out of age order so both sort orders have rows to move.
const CHATS: [name: string, finishedAgo: number][] = [
  ['Sample chat A', 10 * DAY],
  ['Sample chat B', 5 * DAY],
  ['Sample chat C', 1 * DAY],
  ['Sample chat D', 16 * HOUR],
  ['Sample chat E', 3 * DAY]
]

function setupRows(mode: WorktreeAgentSortMode) {
  clearWorktreeAgentExpansionStateForTests()
  clearWorktreeAgentSortModesForTests()
  setWorktreeAgentSortMode(WORKTREE, undefined, mode)
  const tabs: TerminalTab[] = []
  const entries: [string, AgentStatusEntry][] = []
  CHATS.forEach(([name, finishedAgo], index) => {
    const tab: TerminalTab = {
      id: `${WORKTREE}-tab-${index}`,
      ptyId: null,
      worktreeId: WORKTREE,
      title: name,
      customTitle: null,
      color: null,
      sortOrder: index,
      createdAt: now - 20 * DAY + index
    }
    tabs.push(tab)
    const paneKey = `${tab.id}:${LEAF}`
    entries.push([
      paneKey,
      {
        paneKey,
        worktreeId: WORKTREE,
        tabId: tab.id,
        agentType: 'claude',
        state: 'done',
        prompt: name,
        model: 'claude-opus-5-5',
        updatedAt: now,
        stateStartedAt: now - finishedAgo,
        stateHistory: []
      }
    ])
  })
  useAppStore.setState({
    tabsByWorktree: { [WORKTREE]: tabs },
    agentStatusByPaneKey: acceptedAgentStatuses(entries)
  })
}

async function openList(frame: ParentNode) {
  // Many agents fold into a summary pill; open it so the rows and the sort picker are captured.
  if (!frame.querySelector('[data-workspace-agent-row]')) {
    frame.querySelector<HTMLElement>('button')?.click()
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
}

const render = () => (
  <div className="flex flex-col gap-0.5 bg-sidebar p-2 text-sidebar-foreground">
    <WorktreeCardAgents worktreeId={WORKTREE} />
  </div>
)

export const defaultOrder = defineFixture({
  width: 300,
  store: { agentActivityDisplayMode: 'compact' },
  setup: () => setupRows('default'),
  interact: openList,
  render
})

export const recentOrder = defineFixture({
  width: 300,
  store: { agentActivityDisplayMode: 'compact' },
  setup: () => setupRows('recent'),
  interact: openList,
  render
})
