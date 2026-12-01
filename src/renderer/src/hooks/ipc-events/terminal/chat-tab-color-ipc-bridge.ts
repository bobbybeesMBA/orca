import { useAppStore } from '../../../store/index'

const TAB_WAIT_STEP_MS = 250
const TAB_WAIT_LIMIT_MS = 15_000
const pendingBySession = new Map<string, ReturnType<typeof setTimeout>>()

function findChatTabId(sessionId: string): string | null {
  for (const tabs of Object.values(useAppStore.getState().unifiedTabsByWorktree)) {
    const tab = tabs?.find(
      (item) => item.contentType === 'agent-session' && item.entityId === sessionId
    )
    if (tab) {
      return tab.id
    }
  }
  return null
}

/** A launch colors its chat before the window has drawn the tab, so wait briefly for it. */
export function applyChatTabColor(
  { sessionId, color }: { sessionId: string; color: string | null },
  waitedMs = 0
): void {
  clearTimeout(pendingBySession.get(sessionId))
  pendingBySession.delete(sessionId)
  const tabId = findChatTabId(sessionId)
  if (tabId) {
    useAppStore.getState().setTabColor(tabId, color, { recordInteraction: false })
    return
  }
  if (waitedMs >= TAB_WAIT_LIMIT_MS) {
    return
  }
  pendingBySession.set(
    sessionId,
    setTimeout(
      () => applyChatTabColor({ sessionId, color }, waitedMs + TAB_WAIT_STEP_MS),
      TAB_WAIT_STEP_MS
    )
  )
}
