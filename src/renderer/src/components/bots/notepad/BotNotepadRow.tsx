// One to-do: a checkbox, its words (a click edits them), and on hover its grip and Delete. A completed
// one keeps its place in the file, so it has no grip.
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { botTodoKey, type BotTodo } from '../../../../../shared/bots/bot-notepad'
import { BOT_ITEM_ROW_ACTION_OVERLAY } from '../items/bot-item-row-hover-actions'

export function BotNotepadRow({
  todo,
  editor,
  onCheck,
  onEdit,
  onDelete,
  onStep
}: {
  todo: BotTodo
  /** Its words being edited, in their place. */
  editor: React.ReactNode
  onCheck: (done: boolean) => void
  onEdit: () => void
  onDelete: () => void
  /** One place up or down, from the grip's arrow keys. Without it the row has no grip. */
  onStep?: (by: -1 | 1) => void
}): React.JSX.Element {
  const t = useTranslate()
  const { setNodeRef, setActivatorNodeRef, transform, transition, attributes, listeners } =
    useSortable({ id: botTodoKey(todo), disabled: !onStep })
  const reorder = t('bots.notepad.reorder', 'Drag to reorder, or use the Up and Down arrow keys')
  const remove = t('bots.notepad.delete', 'Delete')
  return (
    <div
      ref={setNodeRef}
      role="listitem"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="group/item relative flex min-w-0 items-start gap-2 rounded-sm px-2 py-1 hover:bg-accent has-[:focus-visible]:bg-accent"
    >
      <span className="flex h-5 w-4 shrink-0 items-center justify-center">
        <Checkbox
          className="size-3.5"
          aria-label={todo.text}
          checked={todo.done}
          onCheckedChange={(checked) => onCheck(checked === true)}
        />
      </span>
      {editor ?? (
        <>
          <button
            type="button"
            className={cn(
              'min-w-0 flex-1 cursor-text rounded-sm text-left text-[13px] leading-5 wrap-anywhere focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              todo.done ? 'text-muted-foreground line-through' : 'text-foreground'
            )}
            onClick={onEdit}
          >
            {todo.text}
          </button>
          <span
            // Transparent, not hidden, so Tab reaches them and a moved row's grip can take focus back.
            className={cn(
              BOT_ITEM_ROW_ACTION_OVERLAY,
              'flex opacity-0 group-hover/item:opacity-100 group-has-[:focus-visible]/item:opacity-100'
            )}
          >
            {onStep ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    ref={setActivatorNodeRef}
                    variant="ghost"
                    size="icon-xs"
                    className="cursor-grab touch-none active:cursor-grabbing"
                    {...attributes}
                    {...listeners}
                    aria-label={t('bots.notepad.reorderNamed', 'Reorder {{todo}}', {
                      todo: todo.text
                    })}
                    aria-keyshortcuts="ArrowUp ArrowDown"
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                        event.preventDefault()
                        const grip = event.currentTarget
                        onStep(event.key === 'ArrowUp' ? -1 : 1)
                        requestAnimationFrame(() => grip.focus())
                      }
                    }}
                  >
                    <GripVertical />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={4}>
                  {reorder}
                </TooltipContent>
              </Tooltip>
            ) : null}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('bots.notepad.deleteNamed', 'Delete {{todo}}', { todo: todo.text })}
                  onClick={onDelete}
                >
                  <Trash2 />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={4}>
                {remove}
              </TooltipContent>
            </Tooltip>
          </span>
        </>
      )}
    </div>
  )
}
