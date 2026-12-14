import { CONFIG } from '@sleigh/util'

export function calendar(now, config = CONFIG) {
  const year = now.getFullYear()
  const target = new Date(year, config.targetMonth - 1, config.targetDay)
  const remaining = Math.max(0, +target - +now)
  const total = Math.ceil(remaining / 1000)
  const days = Math.floor(total / 86400)
  const hours = Math.floor(total / 3600) % 24
  const minutes = Math.floor(total / 60) % 60
  const seconds = total % 60
  return { year, finale: !remaining, days, hours, minutes, seconds, remaining }
}

const field = [
  { name: 'Holly Frost', early: 142, late: 232 },
  { name: 'Peppermint Pip', early: 101, late: 171 },
  { name: 'Jingle Finn', early: 61, late: 119 },
  { name: 'Merry Maple', early: 44, late: 78 },
  { name: 'Snowdrop', early: 30, late: 56 },
  { name: 'Toffee Boots', early: 18, late: 36 },
  { name: 'Bramble', early: 11, late: 24 },
  { name: 'Cocoa Bean', early: 6, late: 14 },
  { name: 'Mittens', early: 1, late: 7 },
]

export function cleanName(value) {
  if (typeof value !== 'string') return 'You'
  return (
    Array.from(
      value
        .normalize()
        .replace(/[^\p{L}\p{M}\p{N}' -]/gu, '')
        .trim(),
    )
      .slice(0, 14)
      .join('') || 'You'
  )
}

function rivals(year, ms) {
  const progress = 1 - Math.min(1, ms / (86400000 * 45))
  return field
    .map(({ early, late }, i) =>
      Math.round(early + (late - early) * progress + Math.sin(year + i * 31) * 2),
    )
    .map((n) => Math.max(1, n))
}

export function createSeason(storage, clock, adapter = CONFIG.leaderboardAdapter) {
  const key = 'sleigh.season.' + clock.year
  const read = () => {
    try {
      return JSON.parse(storage.getItem(key)) || {}
    } catch {
      return {}
    }
  }
  const stored = read()
  let name = cleanName(stored.name)
  const number = (n) => (Number.isSafeInteger(n) && n >= 0 && n < 100000000 ? n : 0)
  let best = number(stored.best)
  let scores = rivals(clock.year, clock.remaining).map((n, i) => Math.max(n, number(stored.rivals?.[i])))
  let remaining = clock.remaining
  let saved = true
  const save = (renaming = false) => {
    const current = read()
    if (saved && !renaming && current.name) name = cleanName(current.name)
    best = Math.max(best, number(current.best))
    scores = scores.map((s, i) => Math.max(s, number(current.rivals?.[i])))
    try {
      storage.setItem(key, JSON.stringify({ name, best, rivals: scores }))
      saved = true
    } catch {
      saved = false
    }
  }
  save()
  function board(final = false) {
    const points = final ? rivals(clock.year, 0) : scores
    const entries = field.map(({ name }, i) => ({
      name,
      score: Math.max(points[i], scores[i]),
      me: false,
    }))
    entries.push({ name, score: best, me: true })
    return entries
      .sort((a, b) => b.score - a.score || Number(b.me) - Number(a.me))
      .map((row, i) => ({ ...row, rank: i + 1 }))
  }
  return {
    board,
    get saved() {
      return saved
    },
    get name() {
      return name
    },
    get best() {
      return best
    },
    update(next) {
      remaining = next.remaining
      const nextScores = rivals(clock.year, remaining)
      if (nextScores.some((n, i) => n > scores[i])) {
        scores = nextScores.map((s, i) => Math.max(s, scores[i]))
        save()
      }
    },
    rename(value) {
      name = cleanName(value)
      save(true)
    },
    submit(value) {
      best = Math.max(best, number(read().best))
      if (!remaining || number(value) <= best) return false
      best = number(value)
      save()
      if (adapter?.submit) {
        const row = this.result()
        Promise.resolve()
          .then(() => adapter.submit(row))
          .catch(() => {})
      }
      return true
    },
    result(final = false) {
      const row = board(final).find((e) => e.me)
      const title =
        ['North Star', 'Sleigh Ace', 'Sky Captain'][row.rank - 1] ||
        (best >= 25 ? 'Star Chaser' : 'Snow Voyager')
      return { ...row, title, year: clock.year }
    },
  }
}
