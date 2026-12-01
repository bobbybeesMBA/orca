import { useAppStore } from '@/store'
import { acceptedAgentStatuses } from '@/store/slices/agent-status/status-ownership/accepted-agent-statuses'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import WorktreeCardAgents from './WorktreeCardAgents'
import { clearWorktreeAgentExpansionStateForTests } from './worktree-card-agents-expansion-state'
import { chatTopicColor, type ChatTopic } from '../../../../../../shared/chat-topic-color'
import type { AgentStatusEntry } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import type { TerminalTab } from '../../../../../../shared/workspace-layout/terminal-tab-types'

const now = Date.now()
const MINUTE = 60_000
const LEAF = '11111111-1111-4111-8111-111111111111'
const WORKTREE = 'fixture-agent-colors'

const CHATS: [name: string, topic: ChatTopic | null, state: AgentStatusEntry['state']][] = [
  ['Firmware release', 'pollenpal', 'working'],
  ['Customer follow-ups', 'pollenpal', 'done'],
  ['Android release', 'pollenpal', 'waiting'],
  ['Valuation memo', 'school', 'working'],
  ['Diligence memo with a long name, price section draft', 'school', 'blocked'],
  ['Club budget', 'personal', 'done'],
  ['Camera hub', 'personal', 'working'],
  ['Home dashboard', 'personal', 'done'],
  ['No color set', null, 'working']
]

function setupRows() {
  clearWorktreeAgentExpansionStateForTests()
  const tabs: TerminalTab[] = []
  const entries: [string, AgentStatusEntry][] = []
  CHATS.forEach(([name, topic, state], index) => {
    const tab: TerminalTab = {
      id: `${WORKTREE}-tab-${index}`,
      ptyId: null,
      worktreeId: WORKTREE,
      title: name,
      customTitle: null,
      color: topic ? chatTopicColor(topic, `session-${index}`) : null,
      sortOrder: index,
      createdAt: now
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
        state,
        prompt: name,
        model: 'claude-fable-5-2',
        updatedAt: now,
        stateStartedAt: now - (index + 1) * 7 * MINUTE,
        stateHistory: []
      }
    ])
  })
  useAppStore.setState({
    tabsByWorktree: { [WORKTREE]: tabs },
    agentStatusByPaneKey: acceptedAgentStatuses(entries)
  })
}

export const topicColors = defineFixture({
  width: 300,
  store: { agentActivityDisplayMode: 'compact' },
  setup: setupRows,
  interact: async (frame) => {
    // Many agents fold into a summary pill; open it so the rows are captured.
    if (!frame.querySelector('[data-workspace-agent-row]')) {
      frame.querySelector<HTMLElement>('button')?.click()
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
  },
  render: () => (
    <div className="flex flex-col gap-0.5 bg-sidebar p-2 text-sidebar-foreground">
      <WorktreeCardAgents worktreeId={WORKTREE} />
    </div>
  )
})
