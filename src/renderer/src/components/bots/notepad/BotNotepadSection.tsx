// The owner's own to-dos in a bot's panel: typed, checked, reordered and deleted here, and kept in the
// bot's home where it reads and adds to them. A ticked one is filed under Completed and stays in the file.
import { useEffect, useId, useMemo, useRef } from 'react'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/i18n/use-translate'
import { botRefKey } from '@/lib/bot-hosts'
import { useLatestHandler } from '@/lib/use-latest-handler'
import type { Bot } from '../../../../../shared/bot-types'
import {
  BOT_NOTEPAD_FILE,
  botTodoKey,
  botTodoMoveTarget,
  splitBotTodos,
  type BotTodo,
  type BotTodoChange,
  type BotTodoRef
} from '../../../../../shared/bots/bot-notepad'
import type { BotHome } from '../../settings/bots/bot-home-files'
import { useBotHome } from '../../settings/bots/use-bot-home-file'
import { BotPanelSection, BotPanelSectionHeader } from '../BotPanelSection'
import { useBotPanelFold } from '../use-bot-panel-fold'
import { BotNotepadRow } from './BotNotepadRow'
import { BotNotepadSplit } from './BotNotepadSplit'
import { useBotNotepad } from './use-bot-notepad'
import { useBotNotepadDrafts } from './use-bot-notepad-drafts'
import { useBotNotepadJustTicked } from './use-bot-notepad-just-ticked'

const POINTER = { activationConstraint: { distance: 4 } }

export function BotNotepadSection({
  bot,
  offline
}: {
  bot: Bot
  offline: boolean
}): React.JSX.Element | null {
  const home = useBotHome(bot)
  return home ? <Notepad bot={bot} home={home} offline={offline} /> : null
}

function Notepad({
  bot,
  home,
  offline
}: {
  bot: Bot
  home: BotHome
  offline: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const fold = useBotPanelFold(bot.id, 'notepad')
  // Folded until the owner opens it, as the list's Closed group is: the stored flag flips that default.
  const completedFold = useBotPanelFold(bot.id, 'notepad-completed')
  const completedOpen = !completedFold.open
  const completedId = useId()
  const ticked = useBotNotepadJustTicked()
  const { todos, readFailed, refresh, change } = useBotNotepad(home, offline)
  const { drafts, latest, update } = useBotNotepadDrafts(botRefKey(bot))
  const sensors = useSensors(useSensor(PointerSensor, POINTER))
  const addRow = useRef<HTMLLabelElement>(null)
  const pressedBlank = useRef(false)

  // Typed words that couldn't be saved go back in the add box, so they are never lost.
  const save = async (asked: BotTodoChange, draft: string): Promise<void> => {
    if (!(await change(asked))) {
      update({ adding: [latest().adding, draft].filter(Boolean).join('\n') })
    }
  }
  const commitAdd = (): void => {
    const draft = latest().adding
    if (draft.trim()) {
      update({ adding: '' })
      void save({ kind: 'add', draft }, draft)
    }
  }
  const commitEdit = (): void => {
    const { editing } = latest()
    if (!editing) {
      return
    }
    update({ editing: null })
    // Untouched words stay out of it: the bot may have reworded or removed them meanwhile.
    if (editing.draft !== editing.todo.text) {
      void save({ kind: 'edit', ...editing }, editing.draft)
    }
  }
  // The panel can close without a blur (another tab or bot), and a quit leaves drafts for the next open.
  // With its host offline they wait in storage.
  const commitAll = useLatestHandler(() => {
    if (!offline) {
      commitEdit()
      commitAdd()
    }
  })
  useEffect(() => {
    commitAll()
    return commitAll
  }, [commitAll])

  const listed = useMemo(() => splitBotTodos(todos ?? [], ticked.held), [todos, ticked.held])
  // Places are among the open to-dos; the completed ones between them in the file stay where they are.
  const move = (todo: BotTodoRef, to: number): void => {
    void change({
      kind: 'move',
      todo,
      before: botTodoMoveTarget(todos ?? [], listed.open, todo, to)
    })
  }
  const check = (todo: BotTodo, done: boolean): void => {
    if (done) {
      ticked.hold(botTodoKey(todo))
    } else {
      ticked.release(botTodoKey(todo))
    }
    void change({ kind: 'check', todo, done })
  }
  const { editing } = drafts
  const editor = editing ? (
    <NotepadText
      key="editor"
      label={t('bots.notepad.edit', 'Edit to-do')}
      value={editing.draft}
      autoFocus
      onChange={(draft) => update({ editing: { ...editing, draft } })}
      onCommit={commitEdit}
      onCancel={() => update({ editing: null })}
    />
  ) : null
  const isEdited = (todo: BotTodo): boolean =>
    editing !== null && botTodoKey(todo) === botTodoKey(editing.todo)
  const keys = listed.open.map(botTodoKey)
  const open = (todos ?? []).filter((todo) => !todo.done).length
  const edit = (todo: BotTodo): void => {
    commitEdit()
    update({ editing: { todo, draft: todo.text } })
  }
  return (
    <BotNotepadSplit botKey={botRefKey(bot)} folded={!fold.open}>
      <BotPanelSection
        title={t('bots.notepad.title', 'Your to-dos')}
        fold={fold}
        summary={fold.open || open === 0 ? null : open}
        className="min-h-0 flex-1"
        bodyClassName="min-h-0 flex-1"
      >
        {readFailed && todos === null ? (
          <div
            role="alert"
            className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground"
          >
            <span className="min-w-0 flex-1">
              {t('bots.notepad.readFailed', "Couldn't read {{file}}.", { file: BOT_NOTEPAD_FILE })}
            </span>
            <Button variant="outline" size="xs" onClick={refresh}>
              {t('bots.items.retry', 'Retry')}
            </Button>
          </div>
        ) : null}
        {/* The to-dos scroll; the heading and the add row stay in reach at any height. A click on the
            blank space here starts a to-do, as the add row does. */}
        <div
          className="scrollbar-sleek flex min-h-0 flex-1 flex-col overflow-y-auto"
          onMouseDown={(event) => {
            pressedBlank.current = event.target === event.currentTarget
            // A double click would select the nearest word and take focus back from the add row.
            if (pressedBlank.current && event.detail > 1) {
              event.preventDefault()
            }
          }}
          onClick={(event) => {
            // A press on a row let go over blank space clicks here too, and a Shift+click selects text.
            if (
              pressedBlank.current &&
              event.target === event.currentTarget &&
              !window.getSelection()?.toString()
            ) {
              addRow.current?.control?.focus()
            }
          }}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              const from = keys.indexOf(String(active.id))
              const to = over ? keys.indexOf(String(over.id)) : -1
              if (from !== -1 && to !== -1 && from !== to) {
                move(listed.open[from], to)
              }
            }}
          >
            <SortableContext items={keys} strategy={verticalListSortingStrategy}>
              <div role="list" className="flex flex-col">
                {listed.open.map((todo, index) => (
                  <BotNotepadRow
                    key={botTodoKey(todo)}
                    todo={todo}
                    editor={isEdited(todo) ? editor : null}
                    onCheck={(done) => check(todo, done)}
                    onEdit={() => edit(todo)}
                    onDelete={() => void change({ kind: 'delete', todo })}
                    onStep={(by) => {
                      if (index + by >= 0 && index + by < keys.length) {
                        move(todo, index + by)
                      }
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {/* The bot reworded or removed the to-do being edited: the words stay, and save as a new one. */}
          {editor && todos && !todos.some(isEdited) ? (
            <div className="flex items-start px-2 py-1 pl-8">{editor}</div>
          ) : null}
          {/* Ticked to-dos, out of the way at the bottom; unticking one puts it back above. */}
          {listed.completed.length > 0 ? (
            <section data-bot-notepad-completed="" className="mt-auto flex flex-col gap-0.5 pt-1">
              <BotPanelSectionHeader
                title={t('bots.notepad.completed', 'Completed')}
                fold={{
                  open: completedOpen,
                  onOpenChange: (next) => completedFold.onOpenChange(!next)
                }}
                bodyId={completedId}
                summary={completedOpen ? null : listed.completed.length}
              />
              {completedOpen ? (
                <div id={completedId} role="list" className="flex flex-col">
                  {listed.completed.map((todo) => (
                    <BotNotepadRow
                      key={botTodoKey(todo)}
                      todo={todo}
                      editor={isEdited(todo) ? editor : null}
                      onCheck={(done) => check(todo, done)}
                      onEdit={() => edit(todo)}
                      onDelete={() => void change({ kind: 'delete', todo })}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
        <label
          ref={addRow}
          className="flex min-w-0 shrink-0 items-start gap-2 rounded-sm px-2 py-1 text-muted-foreground focus-within:bg-accent hover:bg-accent"
        >
          <span className="flex h-5 w-4 shrink-0 items-center justify-center">
            <Plus className="size-3.5" />
          </span>
          <NotepadText
            label={t('bots.notepad.add', 'Add a to-do')}
            value={drafts.adding}
            placeholder={t('bots.notepad.add', 'Add a to-do')}
            onChange={(adding) => update({ adding })}
            onCommit={commitAdd}
            onCancel={() => update({ adding: '' })}
          />
        </label>
      </BotPanelSection>
    </BotNotepadSplit>
  )
}

/** Words as typed, growing with them: Enter or leaving saves, Escape drops them. */
function NotepadText({
  label,
  value,
  placeholder,
  autoFocus = false,
  onChange,
  onCommit,
  onCancel
}: {
  label: string
  value: string
  placeholder?: string
  autoFocus?: boolean
  onChange: (value: string) => void
  onCommit: () => void
  onCancel: () => void
}): React.JSX.Element {
  const field = useRef<HTMLTextAreaElement | null>(null)
  useEffect(() => {
    if (autoFocus) {
      field.current?.focus()
      field.current?.setSelectionRange(field.current.value.length, field.current.value.length)
    }
  }, [autoFocus])
  return (
    <Textarea
      ref={field}
      variant="note"
      rows={1}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      className="flex-1"
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) {
          return
        }
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault()
          onCommit()
        } else if (event.key === 'Escape') {
          event.stopPropagation()
          onCancel()
        }
      }}
      onBlur={onCommit}
    />
  )
}
