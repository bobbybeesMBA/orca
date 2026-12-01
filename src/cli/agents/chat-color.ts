import { getOptionalStringFlag } from '../arguments/flags'
import type { RuntimeClient } from '../runtime/client'
import { RuntimeClientError } from '../runtime/connection/types'
import { resolveChatColorRequest } from '../../shared/chat-topic-color'

export type ChatColorFlags = { color?: string; topic?: string }
export type ChatColorResult = { color: string | null; applied: boolean }

/** Undefined when neither flag is present; a bad value is refused before anything starts. */
export function readChatColorFlags(
  flags: Map<string, string | boolean>
): ChatColorFlags | undefined {
  const color = getOptionalStringFlag(flags, 'color')
  const topic = getOptionalStringFlag(flags, 'topic')
  if (color === undefined && topic === undefined) {
    return undefined
  }
  if (color !== undefined && topic !== undefined) {
    throw new RuntimeClientError('invalid_argument', 'Pass --color or --topic, not both.')
  }
  const input = {
    ...(color !== undefined ? { color } : {}),
    ...(topic !== undefined ? { topic } : {})
  }
  const checked = resolveChatColorRequest(input, '')
  if (!checked.ok) {
    throw new RuntimeClientError('invalid_argument', checked.message)
  }
  return input
}

export async function applyChatColor(
  client: RuntimeClient,
  sessionId: string,
  input: ChatColorFlags
): Promise<Awaited<ReturnType<typeof client.call<ChatColorResult>>>> {
  const request = resolveChatColorRequest(input, sessionId)
  if (!request.ok) {
    throw new RuntimeClientError('invalid_argument', request.message)
  }
  return client
    .call<ChatColorResult>('agentSession.setColor', { sessionId, color: request.color })
    .catch((error: unknown) => {
      throw explainColorRefusal(error, sessionId)
    })
}

// The host answers with bare wire codes; say what they mean for this command.
function explainColorRefusal(error: unknown, sessionId: string): unknown {
  if (!(error instanceof RuntimeClientError)) {
    return error
  }
  if (error.message === 'agent_session_identity_required') {
    return new RuntimeClientError(
      'agent_session_identity_required',
      `No open chat with session id ${sessionId} on this host.`
    )
  }
  if (error.message === 'agent_session_color_needs_window') {
    return new RuntimeClientError(
      'capability_unsupported',
      'Not colored: tab colors are kept by the Orca desktop window, and none is open on this host.'
    )
  }
  if (
    error.message === 'structured_agent_session_unsupported' ||
    error.code === 'method_not_found'
  ) {
    return new RuntimeClientError(
      'incompatible_runtime',
      'This Orca host cannot color chats from the CLI. Update Orca on that host, or check that it has chats turned on.'
    )
  }
  return error
}
