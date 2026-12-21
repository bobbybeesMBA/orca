import { defineFixture } from '../../../component-fixtures/component-fixture'
import {
  BotPanelFrame,
  botPanelPage,
  fixtureAutomation,
  fixtureCos,
  stubBotPanel
} from '../../../component-fixtures/fixture-bot-panel'
import { botRefKey } from '@/lib/bot-hosts'
import type { BotActivity } from '../../../../../shared/bots/bot-activity-model'
import { makeTestBotItem } from '../../../../../shared/bots/bot-item.test-fixture'

// A bot's Home with the owner's notepad pinned under its list, and the header's Refresh idle and running.
const now = Date.now()
const bot = { ...fixtureCos, name: 'Garden Helper' }

const ITEMS = [
  makeTestBotItem(12, { title: 'Pick the paint color', status: 'needs_you', lastActivityAt: now }),
  makeTestBotItem(11, { title: 'Confirm the seed order', status: 'needs_you', lastActivityAt: now })
]

const TODOS = `# To-dos

- [ ] Water the plants
- [ ] Measure the shelf by the window, then order two brackets that fit it
- [x] Return the library books
- [ ] Sharpen the pruning shears
- [x] Refill the bird feeder
`

const MANY = `# To-dos\n\n${[
  'Water the plants',
  'Buy twine',
  'Sweep the porch',
  'Order tulip bulbs',
  'Oil the gate hinge',
  'Label the seed jars',
  'Mend the hose',
  'Turn the compost',
  'Stake the tomatoes',
  'Clean the birdbath',
  'Prune the roses',
  'Rake the path'
]
  .map((text) => `- [ ] ${text}`)
  .join('\n')}\n`

const MANY_WITH_COMPLETED = `${MANY}- [x] Return the library books\n- [x] Refill the bird feeder\n`

const refresh = fixtureAutomation('a-refresh', 'Refresh Needs you', 'FREQ=WEEKLY;BYDAY=SU', {
  enabled: false
})

const activity = (running: boolean): BotActivity => ({
  workers: [],
  inProgress: running
    ? [
        {
          kind: 'run',
          key: 'run:r-refresh',
          automationId: 'a-refresh',
          automationName: 'Refresh Needs you',
          runId: 'r-refresh',
          status: 'dispatched',
          sessionId: null,
          dot: null,
          at: now
        }
      ]
    : [],
  completed: [],
  automations: [refresh],
  waits: [],
  upNext: { state: { running: false, seenAt: 0 }, items: [] }
})

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 600))

function scene(
  file: string,
  {
    running = false,
    width = 340,
    height = null,
    completedShown = false
  }: { running?: boolean; width?: number; height?: number | null; completedShown?: boolean },
  then?: (frame: HTMLElement) => void
) {
  return defineFixture({
    width,
    store: botPanelPage(true, null),
    setup: () => {
      stubBotPanel(activity(running), bot, [], ITEMS)()
      window.localStorage.removeItem(`orca.bots.notepadDrafts.${botRefKey(bot)}`)
      const heightKey = `orca.bots.notepadHeight.${botRefKey(bot)}`
      if (height === null) {
        window.localStorage.removeItem(heightKey)
      } else {
        window.localStorage.setItem(heightKey, String(height))
      }
      // The owner's flag flips Completed's default, which is folded.
      window.localStorage.setItem(
        'orca.bots.panelFolds',
        JSON.stringify(completedShown ? { [bot.id]: ['notepad-completed'] } : {})
      )
      let content = file
      Reflect.set(window.api, 'fs', {
        ...window.api.fs,
        readFile: async () => ({ content, isBinary: false }),
        writeFile: async (args: { content: string }) => {
          content = args.content
          return { ok: true }
        }
      })
    },
    interact: async (frame) => {
      await settle()
      then?.(frame)
      await settle()
    },
    render: () => <BotPanelFrame />
  })
}

export const todos = scene(TODOS, {})
export const empty = scene('', {})
// Completed unfolded: the ticked to-dos under the open ones, each unticked back into the list above.
export const completedShown = scene(TODOS, { completedShown: true })
// Ticked a moment ago: struck through in its place before it is filed under Completed.
export const justTicked = scene(TODOS, {}, (frame) =>
  frame.querySelector<HTMLElement>('[aria-label="Water the plants"]')?.click()
)
// More to-dos than the default 40% holds: the list scrolls and the add row stays.
export const many = scene(MANY, {})
// Dragged taller, and dragged as short as it goes.
export const draggedTall = scene(TODOS, { height: 420 })
export const draggedShort = scene(MANY, { height: 72 })
// Taller than its to-dos: the blank space falls between the open ones and Completed.
export const tallCompletedShown = scene(TODOS, { height: 420, completedShown: true })
export const tallEmpty = scene('', { height: 420 })
// Longer than the section: Completed is at the end of the scroll.
export const manyCompletedShown = scene(MANY_WITH_COMPLETED, { height: 220, completedShown: true })
export const shortCompleted = scene(TODOS, { height: 72 })
export const refreshing = scene(TODOS, { running: true })
export const narrow = scene(TODOS, { width: 260 })
export const rowFocused = scene(TODOS, {}, (frame) =>
  frame.querySelector<HTMLElement>('[aria-label="Reorder Water the plants"]')?.focus()
)
export const editing = scene(TODOS, {}, (frame) =>
  [...frame.querySelectorAll('button')]
    .find((button) => button.textContent?.startsWith('Measure'))
    ?.click()
)
