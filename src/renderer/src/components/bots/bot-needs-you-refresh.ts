// Refresh Needs you: the bot's own automation of that name does the checking, in its chat; this only
// starts it and says while it runs.
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { botTarget } from '@/lib/bot-hosts'
import { getToneForAutomationRunStatus } from '../../../../shared/automation-last-run'
import type { Bot } from '../../../../shared/bot-types'
import { runAutomationNowForTarget } from '../automations/hosts/automation-host-client'
import type { BotAutomationCardRow } from './bot-automation-card'
import type { NormalAutomationCardRow } from './bot-automation-row-membership'
import { botErrorMessage } from './bot-presentation'

const NAME = /^refresh needs you\b/iu

const isRefresh = (row: BotAutomationCardRow): row is NormalAutomationCardRow =>
  row.kind === 'automation' && NAME.test(row.row.automation.name.trim())

/** Null for a bot with no "Refresh Needs you" automation. */
export function useBotNeedsYouRefresh(
  bot: Bot,
  rows: readonly BotAutomationCardRow[]
): { running: boolean; run: () => void } | null {
  const row = rows.find(isRefresh)
  // `at` is the host's, set once it took the run: running until Activity lists that run as over.
  const [asked, setAsked] = useState<{ at: number | null } | null>(null)
  const lastRun = row?.row.lastRun
  const listed = asked?.at != null && lastRun !== undefined && lastRun.at >= asked.at
  const over = listed && row?.running === false
  const failed = over && getToneForAutomationRunStatus(lastRun.status) !== 'succeeded'
  useEffect(() => {
    if (failed) {
      toast.error(translate('bots.needsYouRefresh.failed', "Couldn't refresh Needs you"))
    }
  }, [failed])
  if (!row) {
    return null
  }
  const running = (asked !== null && !over) || row.running
  return {
    running,
    run: () => {
      if (running) {
        return
      }
      setAsked({ at: null })
      runAutomationNowForTarget(row.row.automation, botTarget(bot)).then(
        (run) => setAsked({ at: run.createdAt }),
        (error: unknown) => {
          setAsked(null)
          toast.error(botErrorMessage(error))
        }
      )
    }
  }
}
