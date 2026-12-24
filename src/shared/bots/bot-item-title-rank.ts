// A bot can lead a Needs you title with a two-digit rank ("01 " is the most critical), and a red circle
// after it for one that needs action today: "01 🔴 Approve the release note".
const RANKED_TITLE = /^(\d{2}) (🔴\uFE0F?\s*)?(?=\S)/u

export type BotItemTitleRank = {
  /** Null when the title carries no rank. */
  rank: number | null
  today: boolean
  /** The title without the today mark; the rank stays. */
  title: string
}

export function botItemTitleRank(title: string): BotItemTitleRank {
  const match = RANKED_TITLE.exec(title)
  if (!match) {
    return { rank: null, today: false, title }
  }
  const today = match[2] !== undefined
  return {
    rank: Number(match[1]),
    today,
    title: today ? `${match[1]} ${title.slice(match[0].length)}` : title
  }
}
