import { expect, it } from 'vitest'
import type { RpcContext } from '../core'
import type { RpcCallerIdentity } from '../callers/rpc-caller-identity'
import { botItemAnswerActor, botItemOwnerActor } from './bots-caller-gates'

function context(caller: RpcCallerIdentity, pairedDeviceId?: string): RpcContext {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the gates read only these fields.
  return { caller, pairedDeviceId, runtime: { bots: { assertEnabled: () => {} } } } as never
}

const CLI: RpcCallerIdentity = { kind: 'local-cli' }

it('lets the local CLI answer only from outside every chat and terminal', () => {
  expect(botItemAnswerActor(context(CLI), {})).toEqual({ kind: 'owner' })
  expect(() => botItemAnswerActor(context(CLI), { callerSessionId: 'chat-1' })).toThrow(
    /bot never answers its own question/
  )
  expect(() => botItemAnswerActor(context(CLI), { callerTerminalHandle: 'term_1' })).toThrow(
    /bot never answers its own question/
  )
})

it('refuses an agent over a pairing, and keeps every other owner change closed to the CLI', () => {
  const agent: RpcCallerIdentity = { kind: 'paired-device', deviceId: 'd1', agent: true }
  expect(() => botItemAnswerActor(context(agent, 'd1'), {})).toThrow(/not over a pairing/)
  expect(() => botItemOwnerActor(context(CLI))).toThrow(/Only your owner/)
})
