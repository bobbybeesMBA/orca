import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

/** Beside the panel's filter and settings: spins and takes no press while a refresh runs. */
export function BotNeedsYouRefreshButton({
  running,
  disabled,
  onRun
}: {
  running: boolean
  disabled: boolean
  onRun: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const label = running
    ? t('bots.needsYouRefresh.running', 'Refreshing Needs you…')
    : t('bots.needsYouRefresh.label', 'Refresh Needs you')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Not `disabled` while running, so its tooltip and focus stay. */}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-busy={running}
          aria-disabled={running}
          disabled={disabled}
          onClick={running ? undefined : onRun}
        >
          <RefreshCw className={cn(running && 'animate-spin')} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
