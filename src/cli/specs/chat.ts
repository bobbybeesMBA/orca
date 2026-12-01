import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

export const CHAT_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['chat', 'rename'],
    summary: 'Rename a chat tab',
    usage: 'orca chat rename [--session <id>] --name <text> [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'session', 'name'],
    notes: [
      '--session takes the chat session id `orca agent launch` prints. Run inside a chat, it defaults to that chat; with --environment it is required.',
      'The name shows in the tab, the sidebar, Session History and on paired phones, the same as renaming the tab by hand.'
    ],
    examples: [
      'orca chat rename --name "Migrate auth to OAuth"',
      'orca chat rename --session <sessionId> --name "Release notes" --json'
    ]
  },
  {
    path: ['chat', 'color'],
    summary: 'Color a chat tab',
    usage: 'orca chat color [--session <id>] (--color <hex>|none | --topic <name>) [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'session', 'color', 'topic'],
    notes: [
      '--session takes the chat session id `orca agent launch` prints. Run inside a chat, it defaults to that chat.',
      '--color takes a hex color such as #eab308; `none` clears it. --topic pollenpal|school|personal picks a shade for the chat: yellows, blues, or any other hue. The same chat always draws the same shade.',
      'The color shows on the tab, on the chat row in the sidebar and in Recent tabs, and is saved with the workspace. It needs the desktop window to be open.'
    ],
    examples: [
      'orca chat color --session <sessionId> --topic pollenpal',
      'orca chat color --session <sessionId> --color "#3b82f6" --json',
      'orca chat color --color none'
    ]
  }
]
