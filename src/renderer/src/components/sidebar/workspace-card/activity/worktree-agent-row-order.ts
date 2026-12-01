import type { DashboardAgentRow } from '@/components/dashboard/rows/dashboard-agent-row'
import type { AgentDotState } from '../../../../../../shared/agent-dot-state'
import { agentRowDisplayDotState } from '../../../../../../shared/agent-row-dot-state'
import { CHAT_TOPICS, chatTopicOfColor } from '../../../../../../shared/chat-topic-color'

function comparableNumber(value: number | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function comparePaneKeysOrdinal(a: string, b: string): number {
  if (a < b) {
    return -1
  }
  if (a > b) {
    return 1
  }
  return 0
}

const NEEDS_USER_STATES: ReadonlySet<AgentDotState> = new Set(['waiting', 'blocked', 'permission'])

/** A question or permission prompt is holding the agent until the user answers. */
export function agentRowNeedsUser(row: Pick<DashboardAgentRow, 'state' | 'entry' | 'childRow'>) {
  return NEEDS_USER_STATES.has(agentRowDisplayDotState(row))
}

// The sort runs on every status write, so each color resolves to its group once.
const topicRankByColor = new Map<string, number>()

/** Topic groups in CHAT_TOPICS order, then other colors, then rows with no color. */
function topicRank(color: string | null | undefined): number {
  if (!color) {
    return CHAT_TOPICS.length + 1
  }
  let rank = topicRankByColor.get(color)
  if (rank === undefined) {
    const topic = chatTopicOfColor(color)
    rank = topic ? CHAT_TOPICS.indexOf(topic) : CHAT_TOPICS.length
    topicRankByColor.set(color, rank)
  }
  return rank
}

export function compareWorktreeAgentRows(a: DashboardAgentRow, b: DashboardAgentRow): number {
  return (
    Number(agentRowNeedsUser(b)) - Number(agentRowNeedsUser(a)) ||
    topicRank(a.tab.color) - topicRank(b.tab.color) ||
    comparableNumber(a.startedAt) - comparableNumber(b.startedAt) ||
    comparableNumber(a.tab.sortOrder) - comparableNumber(b.tab.sortOrder) ||
    comparableNumber(a.tab.createdAt) - comparableNumber(b.tab.createdAt) ||
    comparePaneKeysOrdinal(a.paneKey, b.paneKey)
  )
}
