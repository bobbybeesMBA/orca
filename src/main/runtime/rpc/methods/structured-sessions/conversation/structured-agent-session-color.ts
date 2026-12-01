// `agentSession.setColor`: a CLI caller colors a chat's tab. The desktop window owns tab colors
// and saves them with the workspace session, so the host hands the edit to the window.

import { defineMethod } from '../../../core'
import { requireRenameStructuredHost } from '../creation/structured-agent-session-gate'
import { ColorParams } from '../../../../../../shared/rpc-contract/structured-agent-session/structured-agent-session-color-params'
import { normalizeRepoBadgeColor } from '../../../../../../shared/repository/appearance/repo-badge-color'

export const STRUCTURED_AGENT_SESSION_COLOR_METHODS = [
  defineMethod({
    name: 'agentSession.setColor',
    permission: 'workspace',
    params: ColorParams,
    handler: async (params, ctx) => {
      const host = await requireRenameStructuredHost(ctx, params.sessionId)
      const color = params.color === null ? null : normalizeRepoBadgeColor(params.color)
      if (params.color !== null && !color) {
        throw new Error('agent_session_color_invalid')
      }
      if (!host.getSessionTabId(params.sessionId)) {
        throw new Error('agent_session_identity_required')
      }
      if (!ctx.runtime.setChatTabColor(params.sessionId, color)) {
        throw new Error('agent_session_color_needs_window')
      }
      return { color, applied: true }
    }
  })
]
