// Which bot changes an agent's CLI may not make; the owner's Orca and phone make them all.
import { InvalidArgumentError, type RpcContext } from '../core'
import { isAgentRpcCaller } from '../callers/rpc-caller-identity'
import type { BotItemOwnerActor } from '../../../bots/bot-items-input'

/** Buttons in the owner's Orca; an agent's CLI never presses them. */
export function ownerOnly(context: RpcContext, refusal: string): void {
  if (isAgentRpcCaller(context.caller)) {
    throw new InvalidArgumentError(refusal)
  }
}

/** The owner's answer from an answer-only caller such as a desk display, which reaches Orca through
 *  the local CLI that agents use too. The store takes only one of the open question's own quick
 *  replies; here a call made from inside any chat or terminal is refused, since a bot never answers its
 *  own question. That claim is what the CLI sends, so it stops a mistaken call, not a determined one. */
export function botItemAnswerActor(
  context: RpcContext,
  claims: { callerSessionId?: string; callerTerminalHandle?: string }
): BotItemOwnerActor {
  if (context.caller?.kind === 'paired-device' && context.caller.agent === true) {
    throw new InvalidArgumentError('Answers come from this computer, not over a pairing.')
  }
  if (claims.callerSessionId || claims.callerTerminalHandle) {
    throw new InvalidArgumentError(
      'Answers come from outside every Orca chat and terminal: a bot never answers its own question.'
    )
  }
  context.runtime.bots.assertEnabled()
  return context.pairedDeviceId
    ? { kind: 'owner', device: context.pairedDeviceId }
    : { kind: 'owner' }
}

export function botItemOwnerActor(context: RpcContext): BotItemOwnerActor {
  ownerOnly(context, 'Only your owner changes items this way, in Orca.')
  context.runtime.bots.assertEnabled()
  return context.pairedDeviceId
    ? { kind: 'owner', device: context.pairedDeviceId }
    : { kind: 'owner' }
}
