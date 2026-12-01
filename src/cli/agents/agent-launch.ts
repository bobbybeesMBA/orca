import type { CommandHandler } from '../dispatch/dispatch'
import {
  callAgentLaunch,
  formatAgentLaunch,
  getAgentLaunchCapabilities,
  parseCliAgent,
  readCliAgentLaunch
} from './agent-launch-request'
import { getRequiredStringFlag } from '../arguments/flags'
import { applyChatColor, readChatColorFlags } from './chat-color'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import {
  getRequiredWorktreeSelector,
  resolveCurrentWorktreeSelector
} from '../workspace-selection/workspace-selector'

export const AGENT_LAUNCH_HANDLERS: Record<string, CommandHandler> = {
  'agent launch': async ({ flags, client, cwd, json, rawArgs }) => {
    const launch = readCliAgentLaunch(flags, parseCliAgent(getRequiredStringFlag(flags, 'agent')), {
      createsWorktree: false
    })
    const colorFlags = readChatColorFlags(flags)
    if (client.isRemote && !flags.has('worktree')) {
      throw new RuntimeClientError(
        'invalid_argument',
        'Remote agent launch requires --worktree because the client cwd cannot identify a server worktree.'
      )
    }
    const selector = flags.get('worktree')
    const current = selector === undefined || selector === 'active' || selector === 'current'
    const worktree = current
      ? await resolveCurrentWorktreeSelector(cwd, client, { agent: launch.agent })
      : await getRequiredWorktreeSelector(flags, 'worktree', cwd, client)
    const capabilities = await getAgentLaunchCapabilities(client)
    if (!capabilities) {
      if (launch.operationId) {
        throw new RuntimeClientError(
          'agent_session_operation_unknown',
          'This host cannot replay the earlier launch. Return to the original execution host; do not retry without --retry-launch.'
        )
      }
      throw new RuntimeClientError(
        'incompatible_runtime',
        'This Orca host cannot start agents from the CLI. Update Orca on the execution host.'
      )
    }
    const result = await callAgentLaunch(
      client,
      launch,
      {
        target: { kind: 'existing', worktree },
        presentation: flags.get('focus') === true ? 'focused' : 'background'
      },
      capabilities,
      rawArgs
    )
    if (!colorFlags) {
      printResult(result, json, formatAgentLaunch)
      return
    }
    // The launch already happened, so a color that cannot be applied is reported, not thrown.
    const { outcome } = result.result
    const tabColor =
      outcome.kind === 'structured'
        ? await applyChatColor(client, outcome.sessionId, colorFlags).then(
            (colored) => ({ color: colored.result.color }),
            (error: unknown) => ({
              notApplied: error instanceof Error ? error.message : String(error)
            })
          )
        : { notApplied: 'Tab colors from the CLI apply to chats; this launch opened a terminal.' }
    printResult(
      { ...result, result: { ...result.result, tabColor } },
      json,
      (value) =>
        `${formatAgentLaunch(value)}
${'color' in tabColor ? `Tab color: ${tabColor.color}` : `Tab color not applied: ${tabColor.notApplied}`}`
    )
  }
}
