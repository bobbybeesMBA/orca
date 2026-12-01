import { describe, expect, it } from 'vitest'
import {
  CHAT_TOPICS,
  chatTopicColor,
  chatTopicOfColor,
  readableTextColorOn,
  resolveChatColorRequest
} from './chat-topic-color'

function hueOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  const raw =
    max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return (raw * 60 + 360) % 360
}

const seeds = Array.from({ length: 200 }, (_, index) => `session-${index}`)

describe('chat topic colors', () => {
  it('keeps every shade inside its topic hue family', () => {
    for (const seed of seeds) {
      const yellow = hueOf(chatTopicColor('pollenpal', seed))
      const blue = hueOf(chatTopicColor('school', seed))
      const other = hueOf(chatTopicColor('personal', seed))
      expect(yellow > 38 && yellow < 60).toBe(true)
      expect(blue > 198 && blue < 234).toBe(true)
      expect((other > 30 && other < 70) || (other > 195 && other < 240)).toBe(false)
    }
  })

  it('gives one chat the same shade every time and different chats different shades', () => {
    expect(chatTopicColor('school', 'a')).toBe(chatTopicColor('school', 'a'))
    expect(new Set(seeds.map((seed) => chatTopicColor('pollenpal', seed))).size).toBeGreaterThan(50)
  })

  it('reads the topic back from every shade it hands out', () => {
    for (const topic of CHAT_TOPICS) {
      for (const seed of seeds) {
        expect(chatTopicOfColor(chatTopicColor(topic, seed))).toBe(topic)
      }
    }
    expect(chatTopicOfColor(null)).toBeNull()
    expect(chatTopicOfColor('#737373')).toBeNull()
    expect(chatTopicOfColor('not a color')).toBeNull()
  })

  it('reads --color before --topic and refuses what is neither', () => {
    expect(resolveChatColorRequest({ color: 'EAB308' }, 's')).toEqual({
      ok: true,
      color: '#eab308'
    })
    expect(resolveChatColorRequest({ color: 'none' }, 's')).toEqual({ ok: true, color: null })
    expect(resolveChatColorRequest({ color: 'yellow' }, 's').ok).toBe(false)
    expect(resolveChatColorRequest({ topic: 'work' }, 's').ok).toBe(false)
  })

  it('picks text that clears 4.5:1 on every topic shade', () => {
    const luminance = (hex: string): number => {
      const [r, g, b] = [1, 3, 5].map((offset) => {
        const unit = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    for (const topic of ['pollenpal', 'school', 'personal'] as const) {
      for (const seed of seeds) {
        const background = chatTopicColor(topic, seed)
        const text = readableTextColorOn(background)
        const [light, dark] = [luminance(background), text === '#000000' ? 0 : 1].sort(
          (a, b) => b - a
        )
        expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
