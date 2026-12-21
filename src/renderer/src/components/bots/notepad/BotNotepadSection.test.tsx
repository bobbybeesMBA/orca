// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAppStore } from '@/store'
import { makeFolderWorkspace } from '@/store/folder-workspaces/folder-workspace.test-fixture'
import { mascotAvatar } from '../../../../../shared/bot-avatar'
import type { Bot } from '../../../../../shared/bot-types'
import { BotNotepadSection } from './BotNotepadSection'

const bot: Bot = {
  id: 'bot-garden',
  name: 'Garden Helper',
  hostId: 'local',
  folder: 'garden',
  folderWorkspaceId: 'fw-garden',
  agent: 'claude',
  avatar: mascotAvatar('G1'),
  paused: false,
  notifications: { needsPermission: true, taskComplete: true, couldNotFinish: true },
  members: [],
  slack: null,
  linear: null,
  github: null,
  chatSessionId: 'chat-garden',
  createdAt: 1,
  updatedAt: 1
}

let file = ''

beforeEach(async () => {
  file = '# To-dos\n\n- [ ] Water the plants\n- [x] Return the library books\n'
  window.localStorage.clear()
  vi.stubGlobal('api', {
    fs: {
      readFile: async () => ({ content: file, isBinary: false }),
      writeFile: async ({ content }: { content: string }) => {
        file = content
        return { ok: true }
      }
    }
  })
  useAppStore.setState({
    folderWorkspaces: [
      makeFolderWorkspace({ id: 'fw-garden', name: bot.name, folderPath: '/home/me/garden' })
    ]
  })
  render(
    <TooltipProvider>
      <BotNotepadSection bot={bot} offline={false} />
    </TooltipProvider>
  )
  await screen.findByText('Water the plants')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const addField = (): HTMLElement => screen.getByRole('textbox', { name: 'Add a to-do' })
const blank = (): HTMLElement =>
  screen.getByText('Water the plants').closest<HTMLElement>('.overflow-y-auto')!

/** A press on one element let go over another; the browser clicks what holds both. */
function press(from: Element, to: Element, clicked: Element): void {
  fireEvent.mouseDown(from)
  fireEvent.mouseUp(to)
  fireEvent.click(clicked)
}

it('starts a to-do from blank space and saves it on Enter', async () => {
  press(blank(), blank(), blank())
  expect(document.activeElement).toBe(addField())

  fireEvent.change(addField(), { target: { value: 'Buy twine' } })
  await act(async () => {
    fireEvent.keyDown(addField(), { key: 'Enter' })
  })
  await vi.waitFor(() => expect(file).toContain('- [ ] Buy twine\n'))
})

it('leaves a press on a to-do or Completed alone', () => {
  const words = screen.getByText('Water the plants')
  const row = words.closest('[role="listitem"]')!
  const completed = screen.getByText('Completed').closest('section')!
  for (const target of [row, completed]) {
    press(target, target, target)
    expect(document.activeElement).not.toBe(addField())
  }
  // Begun on a to-do and let go over blank space, such as a grip let go early.
  press(words, blank(), blank())
  expect(document.activeElement).not.toBe(addField())
})

it('leaves text selected across blank space selected', () => {
  fireEvent.mouseDown(blank())
  window.getSelection()!.selectAllChildren(screen.getByText('Water the plants'))
  fireEvent.click(blank())
  expect(document.activeElement).not.toBe(addField())
  expect(window.getSelection()!.toString()).toBe('Water the plants')
})
