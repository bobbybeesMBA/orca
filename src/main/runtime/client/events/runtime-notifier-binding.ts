import type { RuntimeNotifier } from './runtime-notifier-contract'
import { OrcaRuntimeWithPtyController } from '../../terminal/lifecycle/orca-runtime-pty-controller'

export abstract class RuntimeNotifierBinding extends OrcaRuntimeWithPtyController {
  setNotifier(notifier: RuntimeNotifier | null): void {
    this.notifier = notifier
    if (notifier) {
      this.repositoryForkBackfill.start()
      queueMicrotask(() => this.retrySleptMailboxWakes())
    }
  }

  /** False when no window is attached to apply and save the color. */
  setChatTabColor(sessionId: string, color: string | null): boolean {
    if (!this.notifier?.setChatTabColor) {
      return false
    }
    this.notifier.setChatTabColor(sessionId, color)
    return true
  }

  protected countTerminalSideEffectConsumingClientEventListeners(): number {
    return this.clientEvents.countTerminalSideEffectConsumers()
  }
}
