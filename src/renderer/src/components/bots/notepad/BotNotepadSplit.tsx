// The owner's to-dos pinned under a bot's Home list, with the seam between them dragged to size it:
// the Bots/Projects split of the left sidebar, turned over. Flex shrink, not a measured budget, gives
// height back to the list when the window gets short.
import { useSidebarResize } from '@/hooks/useSidebarResize'
import { useRightSidebarGutterResize } from '@/components/right-sidebar/layout/right-sidebar-gutter-resize'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  BOT_NOTEPAD_MIN_HEIGHT,
  BOT_NOTEPAD_ROOM_ABOVE,
  useBotNotepadHeight
} from './use-bot-notepad-height'

// The hook's numeric size; 0 renders the default, sized by the to-dos up to the class's 40% cap.
const DEFAULT_HEIGHT = 0
const STEP = 8

function maxHeight(section: HTMLElement): number {
  // The panel wraps it in a `display: contents` fieldset, which has no height of its own.
  let column = section.parentElement
  while (column && getComputedStyle(column).display === 'contents') {
    column = column.parentElement
  }
  const panel = column?.offsetHeight ?? Infinity
  return Math.max(BOT_NOTEPAD_MIN_HEIGHT, panel - BOT_NOTEPAD_ROOM_ABOVE)
}

function applyHeight(section: HTMLElement, size: number): void {
  section.style.height = size > DEFAULT_HEIGHT ? `${size}px` : ''
  // A height dragged in a taller window still leaves the list its room in a shorter one.
  section.style.maxHeight = size > DEFAULT_HEIGHT ? `calc(100% - ${BOT_NOTEPAD_ROOM_ABOVE}px)` : ''
}

export function BotNotepadSplit({
  botKey,
  folded,
  children
}: {
  botKey: string
  /** Folded, it is only its heading, with no seam to drag. */
  folded: boolean
  children: React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const [savedHeight, setSavedHeight] = useBotNotepadHeight(botKey)
  const { containerRef, onResizeStart, isResizing } = useSidebarResize<HTMLDivElement>({
    axis: 'y',
    isOpen: true,
    width: folded ? DEFAULT_HEIGHT : (savedHeight ?? DEFAULT_HEIGHT),
    minWidth: BOT_NOTEPAD_MIN_HEIGHT,
    maxWidth: Infinity,
    // The seam is the section's top edge: dragging up makes it taller.
    deltaSign: -1,
    setWidth: setSavedHeight,
    measureStartSize: (section) => section.offsetHeight,
    measureMaxSize: maxHeight,
    applyRenderedSize: applyHeight
  })
  // Its left padding starts the sidebar's own resize, as the list's does.
  const gutterResize = useRightSidebarGutterResize(containerRef)
  return (
    <div
      data-bot-notepad-split=""
      // The wider left padding matches the list above; the border is the seam, dragged or not.
      className={cn(
        'relative flex shrink flex-col border-t border-border/60 pt-1.5 pr-2 pb-2 pl-3.5',
        folded ? 'shrink-0' : 'max-h-[40%] min-h-[72px]'
      )}
      {...gutterResize}
    >
      {children}
      {folded ? null : (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="horizontal"
          aria-valuenow={savedHeight ?? BOT_NOTEPAD_MIN_HEIGHT}
          aria-label={t('bots.notepad.resize', 'Resize your to-dos')}
          className={cn(
            'group absolute inset-x-0 -top-1 z-10 h-2 cursor-row-resize outline-none focus-visible:bg-ring/10',
            isResizing && 'bg-ring/10'
          )}
          onMouseDown={(event) => {
            // The drag overlay covers the handle after the first press, so onDoubleClick never fires.
            if (event.detail >= 2) {
              event.preventDefault()
              setSavedHeight(null)
              return
            }
            onResizeStart(event)
          }}
          onFocus={(event) =>
            event.currentTarget.setAttribute(
              'aria-valuenow',
              String(containerRef.current?.offsetHeight)
            )
          }
          onKeyDown={(event) => {
            const section = containerRef.current
            if (!section || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
              return
            }
            event.preventDefault()
            const next = Math.max(
              BOT_NOTEPAD_MIN_HEIGHT,
              Math.min(
                maxHeight(section),
                section.offsetHeight + (event.key === 'ArrowUp' ? STEP : -STEP)
              )
            )
            setSavedHeight(next)
            event.currentTarget.setAttribute('aria-valuenow', String(next))
          }}
        >
          {/* Recolors the seam on hover. The handle sits 3px above the border. */}
          <div className="absolute inset-x-0 top-0.75 h-px bg-transparent transition-colors group-hover:bg-ring group-active:bg-ring group-focus-visible:bg-ring" />
        </div>
      )}
    </div>
  )
}
