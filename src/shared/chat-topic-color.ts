import { normalizeRepoBadgeColor } from './repository/appearance/repo-badge-color'

export const CHAT_TOPICS = ['pollenpal', 'school', 'personal'] as const
export type ChatTopic = (typeof CHAT_TOPICS)[number]

type HueBand = readonly [from: number, to: number]

// One hue family per topic; personal takes every band the other two leave free.
const TOPIC_HUE_BANDS: Record<ChatTopic, readonly HueBand[]> = {
  pollenpal: [[40, 58]],
  school: [[200, 232]],
  personal: [
    [0, 22],
    [85, 165],
    [170, 190],
    [255, 290],
    [300, 345]
  ]
}

export function isChatTopic(value: string): value is ChatTopic {
  return CHAT_TOPICS.some((topic) => topic === value)
}

// FNV-1a: the same chat keeps its shade without storing which shade it drew.
function hashSeed(seed: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < seed.length; index++) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 0x01000193)
  }
  return hash >>> 0
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const sector = hue / 60
  const second = chroma * (1 - Math.abs((sector % 2) - 1))
  const [r, g, b] =
    sector < 1
      ? [chroma, second, 0]
      : sector < 2
        ? [second, chroma, 0]
        : sector < 3
          ? [0, chroma, second]
          : sector < 4
            ? [0, second, chroma]
            : sector < 5
              ? [second, 0, chroma]
              : [chroma, 0, second]
  const lift = lightness - chroma / 2
  return `#${[r, g, b]
    .map((channel) =>
      Math.round((channel + lift) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

/** A shade inside the topic's hue family, chosen by `seed` so it is stable per chat. */
export function chatTopicColor(topic: ChatTopic, seed: string): string {
  const hash = hashSeed(`${topic}\0${seed}`)
  const bands = TOPIC_HUE_BANDS[topic]
  const span = bands.reduce((total, [from, to]) => total + (to - from), 0)
  let offset = hash % span
  let hue = bands[0][0]
  for (const [from, to] of bands) {
    if (offset < to - from) {
      hue = from + offset
      break
    }
    offset -= to - from
  }
  const saturation = 0.7 + ((hash >>> 8) % 26) / 100
  const lightness = 0.42 + ((hash >>> 16) % 25) / 100
  return hslToHex(hue, saturation, lightness)
}

function hueOfHex(hex: string): number | null {
  const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
  const max = Math.max(r, g, b)
  const span = max - Math.min(r, g, b)
  // A gray has no hue, so it belongs to no topic.
  if (span < 26) {
    return null
  }
  const sector =
    max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4
  return sector * 60
}

/** The topic whose hue family holds `color`; null for no color, a gray, or a hue between families. */
export function chatTopicOfColor(color: unknown): ChatTopic | null {
  const hex = normalizeRepoBadgeColor(color)
  const hue = hex ? hueOfHex(hex) : null
  if (hue === null) {
    return null
  }
  // Rounding in hslToHex can move a shade a fraction of a degree past its band's edge.
  return (
    CHAT_TOPICS.find((topic) =>
      TOPIC_HUE_BANDS[topic].some(([from, to]) => hue >= from - 1 && hue <= to + 1)
    ) ?? null
  )
}

export type ChatColorRequest = { ok: true; color: string | null } | { ok: false; message: string }

/** `--color <hex>|none` wins over `--topic`; a topic needs the chat's id to pick its shade. */
export function resolveChatColorRequest(
  input: { color?: string; topic?: string },
  seed: string
): ChatColorRequest {
  if (input.color !== undefined) {
    if (input.color.trim().toLowerCase() === 'none') {
      return { ok: true, color: null }
    }
    const color = normalizeRepoBadgeColor(input.color)
    return color
      ? { ok: true, color }
      : { ok: false, message: '--color takes a hex color such as #eab308, or none.' }
  }
  const topic = input.topic?.trim().toLowerCase() ?? ''
  return isChatTopic(topic)
    ? { ok: true, color: chatTopicColor(topic, seed) }
    : { ok: false, message: `--topic takes one of: ${CHAT_TOPICS.join(', ')}.` }
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const unit = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Black or white, whichever reads better on `background`; null when it is not a hex color. */
export function readableTextColorOn(background: unknown): '#000000' | '#ffffff' | null {
  const hex = normalizeRepoBadgeColor(background)
  if (!hex) {
    return null
  }
  // Equal contrast against black and white falls at luminance 0.179.
  return relativeLuminance(hex) > 0.179 ? '#000000' : '#ffffff'
}
