// The owner's to-dos for one bot: the checkbox lines of TODO.md in its home, which the owner edits in
// the bot's panel and the bot edits as a file. Every change is one line's, made to the text as it is
// now, so neither side's save takes out the other's.

/** The notepad's file, in the bot's home. */
export const BOT_NOTEPAD_FILE = 'TODO.md'

const HEADING = '# To-dos'
const TODO_LINE = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+)(\S.*?)\s*$/u
const LIST_MARK = /^\s*(?:[-*+]\s+)?(?:\[[ xX]\]\s+)?/u

/** A to-do by its words: the `nth` line saying exactly them, as line numbers move under other edits. */
export type BotTodoRef = { text: string; nth: number }
export type BotTodo = BotTodoRef & { done: boolean }

export type BotTodoChange =
  | { kind: 'add'; draft: string }
  /** An emptied draft deletes the to-do. */
  | { kind: 'edit'; todo: BotTodoRef; draft: string }
  | { kind: 'check'; todo: BotTodoRef; done: boolean }
  | { kind: 'delete'; todo: BotTodoRef }
  /** Null moves it last. */
  | { kind: 'move'; todo: BotTodoRef; before: BotTodoRef | null }

/** A to-do with its lines: its own, then the indented notes under it, up to `end`. */
type PlacedTodo = BotTodo & { start: number; end: number }

export function botTodoKey({ text, nth }: BotTodoRef): string {
  return `${nth}:${text}`
}

function placedTodos(lines: readonly string[]): PlacedTodo[] {
  const seen = new Map<string, number>()
  return lines.flatMap((line, start) => {
    const match = TODO_LINE.exec(line)
    if (!match) {
      return []
    }
    const text = match[4]
    const nth = seen.get(text) ?? 0
    seen.set(text, nth + 1)
    let end = start + 1
    while (end < lines.length && /^\s+\S/u.test(lines[end]) && !TODO_LINE.test(lines[end])) {
      end += 1
    }
    return [{ text, nth, done: match[2] !== ' ', start, end }]
  })
}

export function readBotTodos(file: string): BotTodo[] {
  return placedTodos(file.split(/\r?\n/u)).map(({ text, nth, done }) => ({ text, nth, done }))
}

/** The to-dos as the panel lists them: those still to do, then the done ones filed under Completed.
 *  A done to-do named in `held` (by key) stays with the open ones, as one just ticked does for a moment. */
export function splitBotTodos(
  todos: readonly BotTodo[],
  held: ReadonlySet<string>
): { open: BotTodo[]; completed: BotTodo[] } {
  const open: BotTodo[] = []
  const completed: BotTodo[] = []
  for (const todo of todos) {
    ;(todo.done && !held.has(botTodoKey(todo)) ? completed : open).push(todo)
  }
  return { open, completed }
}

/** Where a to-do dragged to place `to` among the listed ones goes in the whole file: before the listed
 *  to-do it lands on, or straight after the last listed one, ahead of any unlisted to-do below it. */
export function botTodoMoveTarget(
  todos: readonly BotTodo[],
  listed: readonly BotTodo[],
  moved: BotTodoRef,
  to: number
): BotTodoRef | null {
  const others = (list: readonly BotTodo[]): BotTodo[] =>
    list.filter((entry) => botTodoKey(entry) !== botTodoKey(moved))
  const rest = others(listed)
  if (rest[to]) {
    return rest[to]
  }
  const last = rest.at(-1)
  const all = others(todos)
  const after = last ? all.findIndex((entry) => botTodoKey(entry) === botTodoKey(last)) : -1
  return after === -1 ? null : (all[after + 1] ?? null)
}

/** A draft's to-dos, one per line; a pasted list loses its own marks. */
function draftTodos(draft: string): string[] {
  const lines = draft.split(/\r?\n/u)
  return lines
    .map((line) => (lines.length > 1 ? line.replace(LIST_MARK, '') : line).trim())
    .filter(Boolean)
}

const todoLine = (text: string): string => `- [ ] ${text}`

function addedTo(lines: string[], todos: readonly PlacedTodo[], texts: readonly string[]): void {
  const last = todos.at(-1)
  if (last) {
    lines.splice(last.end, 0, ...texts.map(todoLine))
    return
  }
  while (lines.length > 0 && lines.at(-1)?.trim() === '') {
    lines.pop()
  }
  lines.push(...(lines.length > 0 ? [''] : [HEADING, '']), ...texts.map(todoLine), '')
}

/** The file with one change made. A change to a to-do that is gone leaves the file as it is, except an
 *  edit, whose words are added so they are never lost. */
export function withBotTodoChange(file: string, change: BotTodoChange): string {
  const lines = file.split(/\r?\n/u)
  const todos = placedTodos(lines)
  const find = (ref: BotTodoRef): PlacedTodo | undefined =>
    todos.find((todo) => todo.text === ref.text && todo.nth === ref.nth)
  const todo = change.kind === 'add' ? undefined : find(change.todo)
  switch (change.kind) {
    case 'add': {
      const texts = draftTodos(change.draft)
      if (texts.length === 0) {
        return file
      }
      addedTo(lines, todos, texts)
      break
    }
    case 'edit': {
      const [first, ...rest] = draftTodos(change.draft)
      if (first === undefined) {
        return withBotTodoChange(file, { kind: 'delete', todo: change.todo })
      }
      if (!todo) {
        addedTo(lines, todos, [first, ...rest])
        break
      }
      if (first === todo.text && rest.length === 0) {
        return file
      }
      lines.splice(todo.end, 0, ...rest.map(todoLine))
      lines[todo.start] = lines[todo.start].replace(
        TODO_LINE,
        (_line, open: string, mark: string, close: string) => `${open}${mark}${close}${first}`
      )
      break
    }
    case 'check':
      if (!todo || todo.done === change.done) {
        return file
      }
      lines[todo.start] = lines[todo.start].replace(
        TODO_LINE,
        (_line, open: string, _mark: string, close: string, text: string) =>
          `${open}${change.done ? 'x' : ' '}${close}${text}`
      )
      break
    case 'delete':
      if (!todo) {
        return file
      }
      lines.splice(todo.start, todo.end - todo.start)
      break
    case 'move': {
      const before = change.before ? find(change.before) : null
      const at = before === null ? todos.at(-1)?.end : before?.start
      if (!todo || at === undefined || at === todo.start || at === todo.end) {
        return file
      }
      const moved = lines.splice(todo.start, todo.end - todo.start)
      lines.splice(at > todo.start ? at - moved.length : at, 0, ...moved)
      break
    }
  }
  return lines.join(file.includes('\r\n') ? '\r\n' : '\n')
}
