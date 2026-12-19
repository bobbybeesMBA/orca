import { describe, expect, it } from 'vitest'
import { botTodoMoveTarget, readBotTodos, splitBotTodos, withBotTodoChange } from './bot-notepad'

const ref = (text: string, nth = 0) => ({ text, nth })

const FILE = `# To-dos

Notes the bot keeps here.

- [ ] Water the plants
  - by the window
- [x] Book a room
* [ ] Call the shop

## Later
`

describe('withBotTodoChange', () => {
  it('starts a missing file and adds after the last to-do, leaving every other line', () => {
    expect(withBotTodoChange('', { kind: 'add', draft: 'Buy tea' })).toBe(
      '# To-dos\n\n- [ ] Buy tea\n'
    )
    expect(withBotTodoChange(FILE, { kind: 'add', draft: 'Buy tea' })).toBe(
      FILE.replace('* [ ] Call the shop\n', '* [ ] Call the shop\n- [ ] Buy tea\n')
    )
    expect(withBotTodoChange('Only prose', { kind: 'add', draft: 'Buy tea' })).toBe(
      'Only prose\n\n- [ ] Buy tea\n'
    )
  })

  it('adds one to-do per pasted line, without the marks of the pasted list', () => {
    const file = withBotTodoChange('', { kind: 'add', draft: '- [ ] One\n\n* Two\r\nThree' })
    expect(readBotTodos(file).map((todo) => todo.text)).toEqual(['One', 'Two', 'Three'])
  })

  it('keeps an edit whose to-do the bot reworded or removed meanwhile', () => {
    const botSaved = FILE.replace('Water the plants', 'Water the ferns')
    const file = withBotTodoChange(botSaved, {
      kind: 'edit',
      todo: ref('Water the plants'),
      draft: 'Water the plants twice'
    })
    expect(readBotTodos(file).map((todo) => todo.text)).toEqual([
      'Water the ferns',
      'Book a room',
      'Call the shop',
      'Water the plants twice'
    ])
  })

  it('edits and checks only the line it names, $ signs and repeats included', () => {
    const twice = '- [ ] Pay\n- [x] Pay\n'
    expect(
      withBotTodoChange(twice, { kind: 'edit', todo: ref('Pay', 1), draft: "Pay $& and $'" })
    ).toBe("- [ ] Pay\n- [x] Pay $& and $'\n")
    expect(withBotTodoChange(twice, { kind: 'check', todo: ref('Pay'), done: true })).toBe(
      '- [x] Pay\n- [x] Pay\n'
    )
  })

  it('moves and deletes a to-do with the notes under it', () => {
    expect(
      withBotTodoChange(FILE, { kind: 'move', todo: ref('Water the plants'), before: null })
    ).toContain(
      '- [x] Book a room\n* [ ] Call the shop\n- [ ] Water the plants\n  - by the window\n\n## Later'
    )
    expect(
      withBotTodoChange(FILE, {
        kind: 'move',
        todo: ref('Call the shop'),
        before: ref('Water the plants')
      })
    ).toContain('here.\n\n* [ ] Call the shop\n- [ ] Water the plants\n  - by the window\n- [x]')
    expect(withBotTodoChange(FILE, { kind: 'delete', todo: ref('Water the plants') })).toBe(
      FILE.replace('- [ ] Water the plants\n  - by the window\n', '')
    )
  })

  it('leaves the file alone when the to-do is gone, and keeps Windows line endings', () => {
    expect(withBotTodoChange(FILE, { kind: 'delete', todo: ref('Gone') })).toBe(FILE)
    expect(withBotTodoChange(FILE, { kind: 'check', todo: ref('Gone'), done: true })).toBe(FILE)
    expect(withBotTodoChange('- [ ] A\r\n- [ ] B\r\n', { kind: 'delete', todo: ref('A') })).toBe(
      '- [ ] B\r\n'
    )
  })
})

describe('splitBotTodos', () => {
  const todos = readBotTodos('- [ ] A\n- [x] B\n- [ ] C\n- [x] D\n- [x] B\n')
  const texts = (list: readonly { text: string }[]) => list.map((todo) => todo.text)

  it('files done to-dos under completed, in the order of the file', () => {
    const { open, completed } = splitBotTodos(todos, new Set())
    expect(texts(open)).toEqual(['A', 'C'])
    expect(completed).toEqual([
      { text: 'B', nth: 0, done: true },
      { text: 'D', nth: 0, done: true },
      { text: 'B', nth: 1, done: true }
    ])
  })

  it('keeps a held done to-do in its place among the open ones', () => {
    const { open, completed } = splitBotTodos(todos, new Set(['1:B', '0:A']))
    expect(texts(open)).toEqual(['A', 'C', 'B'])
    expect(texts(completed)).toEqual(['B', 'D'])
  })
})

describe('botTodoMoveTarget', () => {
  const todos = readBotTodos('- [ ] A\n- [x] B\n- [ ] C\n- [x] D\n- [ ] E\n- [x] F\n')
  const { open } = splitBotTodos(todos, new Set())

  it('lands before the open to-do at that place', () => {
    expect(botTodoMoveTarget(todos, open, ref('E'), 0)).toMatchObject({ text: 'A' })
    expect(botTodoMoveTarget(todos, open, ref('A'), 1)).toMatchObject({ text: 'E' })
  })

  it('lands straight after the last open to-do when moved to the end', () => {
    expect(botTodoMoveTarget(todos, open, ref('A'), 2)).toMatchObject({ text: 'F' })
    const moved = withBotTodoChange('- [ ] A\n- [ ] C\n- [x] D\n', {
      kind: 'move',
      todo: ref('A'),
      before: botTodoMoveTarget(
        readBotTodos('- [ ] A\n- [ ] C\n- [x] D\n'),
        [
          { text: 'A', nth: 0, done: false },
          { text: 'C', nth: 0, done: false }
        ],
        ref('A'),
        1
      )
    })
    expect(moved).toBe('- [ ] C\n- [ ] A\n- [x] D\n')
    expect(
      botTodoMoveTarget(
        readBotTodos('- [ ] A\n- [ ] C\n'),
        readBotTodos('- [ ] A\n- [ ] C\n'),
        ref('A'),
        1
      )
    ).toBeNull()
  })
})
