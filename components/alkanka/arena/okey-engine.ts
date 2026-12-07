export type Tile = { id: number; color: number; num: number; fake?: boolean }
export const COLOR_NAMES = ['Kırmızı', 'Siyah', 'Mavi', 'Sarı']

export function createDeck(rand: () => number = Math.random): Tile[] {
  const tiles: Tile[] = []
  let id = 0
  for (let copy = 0; copy < 2; copy++)
    for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) tiles.push({ id: id++, color: c, num: n })
  tiles.push({ id: id++, color: -1, num: 0, fake: true }, { id: id++, color: -1, num: 0, fake: true })
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[tiles[i], tiles[j]] = [tiles[j], tiles[i]]
  }
  return tiles
}

export type Okey = { color: number; num: number }

export function okeyFrom(indicator: Tile): Okey {
  return { color: indicator.color, num: indicator.num === 13 ? 1 : indicator.num + 1 }
}

export const isJoker = (t: Tile, ok: Okey) => !t.fake && t.color === ok.color && t.num === ok.num
export const valueOf = (t: Tile, ok: Okey) => (t.fake ? ok : { color: t.color, num: t.num })

type Counts = number[][]

function toCounts(tiles: Tile[], ok: Okey) {
  const counts: Counts = Array.from({ length: 4 }, () => Array(15).fill(0))
  let jokers = 0
  for (const t of tiles) {
    if (isJoker(t, ok)) jokers++
    else {
      const v = valueOf(t, ok)
      counts[v.color][v.num]++
    }
  }
  return { counts, jokers }
}

function first(counts: Counts): [number, number] | null {
  for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) if (counts[c][n] > 0) return [c, n]
  return null
}

function solve(counts: Counts, jokers: number): boolean {
  const f = first(counts)
  if (!f) return jokers === 0
  const [c, n] = f
  counts[c][n]--

  // Set: same number, distinct colours.
  const others = [0, 1, 2, 3].filter((o) => o !== c && counts[o][n] > 0)
  for (let mask = 0; mask < 1 << others.length; mask++) {
    const picked = others.filter((_, i) => mask & (1 << i))
    for (let j = 0; j <= Math.min(jokers, 3); j++) {
      const size = 1 + picked.length + j
      if (size < 3 || size > 4) continue
      picked.forEach((o) => counts[o][n]--)
      const ok = solve(counts, jokers - j)
      picked.forEach((o) => counts[o][n]++)
      if (ok) return (counts[c][n]++, true)
    }
  }

  // Run upward from n, optional leading jokers; 13 may be followed by 1.
  const runUp = (lead: number): boolean => {
    const walk = (num: number, len: number, j: number, used: number[]): boolean => {
      if (len >= 3 && solve(counts, j)) return true
      if (num > 14) return false
      const actual = num === 14 ? 1 : num
      if (counts[c][actual] > 0) {
        counts[c][actual]--
        const ok = walk(num + 1, len + 1, j, [...used, actual])
        counts[c][actual]++
        if (ok) return true
      }
      if (j > 0 && walk(num + 1, len + 1, j - 1, used)) return true
      return false
    }
    return walk(n + 1, 1 + lead, jokers - lead, [])
  }
  for (let lead = 0; lead <= jokers && n - lead >= 1; lead++) if (runUp(lead)) return (counts[c][n]++, true)

  // 1 used as the top of 12-13-1.
  if (n === 1) {
    const walkDown = (num: number, len: number, j: number): boolean => {
      if (len >= 3 && solve(counts, j)) return true
      if (num < 2) return false
      if (counts[c][num] > 0) {
        counts[c][num]--
        const ok = walkDown(num - 1, len + 1, j)
        counts[c][num]++
        if (ok) return true
      }
      return j > 0 && walkDown(num - 1, len + 1, j - 1)
    }
    if (walkDown(13, 1, jokers)) return (counts[c][n]++, true)
  }

  counts[c][n]++
  return false
}

export function isWinningHand(tiles: Tile[], ok: Okey): 'seri' | 'cift' | null {
  if (tiles.length !== 14) return null
  const { counts, jokers } = toCounts(tiles, ok)
  let singles = 0
  for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) if (counts[c][n] === 1) singles++
  if (singles <= jokers && (jokers - singles) % 2 === 0) return 'cift'
  return solve(counts, jokers) ? 'seri' : null
}

/** Payout factor of a finish: çift doubles it and closing by throwing the okey doubles it again. */
export function finishMultiplier(tile: Tile, kind: 'seri' | 'cift', ok: Okey) {
  return (kind === 'cift' ? 2 : 1) * (isJoker(tile, ok) ? 2 : 1)
}

export function finishLabel(tile: Tile, kind: 'seri' | 'cift', ok: Okey) {
  const joker = isJoker(tile, ok)
  if (kind === 'cift') return joker ? 'Çiftten ve okeyle bitti' : 'Çiftten bitti'
  return joker ? 'Okeyle bitti' : 'Normal bitti'
}

/** The finish (if any) reached by throwing this exact tile. */
export function winningKindFor(hand: Tile[], tileId: number, ok: Okey) {
  const rest = hand.filter((x) => x.id !== tileId)
  return rest.length === hand.length ? null : isWinningHand(rest, ok)
}

/** `exclude` is the tile just picked from the floor, which may not be thrown back this turn. */
export function findWinningDiscard(hand: Tile[], ok: Okey, exclude?: number | null) {
  let best: { tile: Tile; kind: 'seri' | 'cift' } | null = null
  for (const t of hand) {
    if (t.id === exclude) continue
    const kind = winningKindFor(hand, t.id, ok)
    if (kind && (!best || finishMultiplier(t, kind, ok) > finishMultiplier(best.tile, best.kind, ok))) best = { tile: t, kind }
  }
  return best
}

function tileScore(t: Tile, hand: Tile[], ok: Okey) {
  if (isJoker(t, ok)) return 100
  const v = valueOf(t, ok)
  const holdsJoker = hand.some((o) => o.id !== t.id && isJoker(o, ok))
  let s = 0
  for (const o of hand) {
    if (o.id === t.id || isJoker(o, ok)) continue
    const w = valueOf(o, ok)
    if (w.color === v.color) {
      const d = Math.abs(w.num - v.num)
      const wrap = (w.num === 1 && v.num === 13) || (w.num === 13 && v.num === 1)
      if (d === 1 || wrap) s += 3
      else if (d === 2) s += holdsJoker ? 2.2 : 1.2
      else if (d === 0) s += 1
    } else if (w.num === v.num) s += 2.6
  }
  return s
}

export function handScore(hand: Tile[], ok: Okey) {
  return hand.reduce((acc, t) => acc + Math.min(tileScore(t, hand, ok), 9), 0)
}

/** Pairs held (jokers fill singles); a hand with many pairs is better played towards çift. */
function pairShape(hand: Tile[], ok: Okey) {
  const { counts, jokers } = toCounts(hand, ok)
  let pairs = 0
  for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) pairs += Math.floor(counts[c][n] / 2)
  return pairs + jokers * 0.5
}

/** Most tiles that fit into sets and runs at once; the rest are the hand's dead tiles. */
function meldCover(counts: Counts, jokers: number, memo: Map<string, number>): number {
  const f = first(counts)
  if (!f) return 0
  const key = counts.map((r) => r.join('')).join('|') + jokers
  const seen = memo.get(key)
  if (seen !== undefined) return seen
  const [c, n] = f
  counts[c][n]--
  let best = meldCover(counts, jokers, memo)

  const others = [0, 1, 2, 3].filter((o) => o !== c && counts[o][n] > 0)
  for (let mask = 0; mask < 1 << others.length; mask++) {
    const picked = others.filter((_, i) => mask & (1 << i))
    for (let j = 0; j <= Math.min(jokers, 2); j++) {
      const size = 1 + picked.length + j
      if (size < 3 || size > 4) continue
      picked.forEach((o) => counts[o][n]--)
      best = Math.max(best, size + meldCover(counts, jokers - j, memo))
      picked.forEach((o) => counts[o][n]++)
    }
  }

  const walk = (num: number, len: number, j: number) => {
    if (len >= 3) best = Math.max(best, len + meldCover(counts, j, memo))
    if (num > 14 || len >= 13) return
    const actual = num === 14 ? 1 : num
    if (counts[c][actual] > 0) {
      counts[c][actual]--
      walk(num + 1, len + 1, j)
      counts[c][actual]++
    }
    if (j > 0) walk(num + 1, len + 1, j - 1)
  }
  walk(n + 1, 1, jokers)

  counts[c][n]++
  memo.set(key, best)
  return best
}

function meldTiles(hand: Tile[], ok: Okey) {
  const { counts, jokers } = toCounts(hand, ok)
  return Math.min(hand.length, meldCover(counts, jokers, new Map()))
}

/** Strength of a 14-tile hand: meld potential, or the çift route once it is clearly ahead. */
function handValue(hand: Tile[], ok: Okey) {
  const seri = meldTiles(hand, ok) * 5 + handScore(hand, ok) * 0.5
  const pairs = pairShape(hand, ok)
  const cift = pairs >= 5 ? pairs * 14 : 0
  return Math.max(seri, cift)
}

/** `rand` makes the small tie-breaking noise reproducible, so the server can replay a bot table exactly. */
type DiscardOpts = { exclude?: number | null; avoid?: Tile[]; safe?: Tile[]; seen?: Tile[]; rand?: () => number }

const OUT_WEIGHT = 0.5

/** Unseen copies of tiles that would let a 14-tile hand fit one more tile into its melds. */
function liveOuts(rest: Tile[], ok: Okey, seen: Tile[]) {
  const gone = Array.from({ length: 4 }, () => Array(14).fill(0))
  for (const t of [...rest, ...seen]) if (!t.fake) gone[t.color][t.num]++
  const near = Array.from({ length: 4 }, () => Array(14).fill(false))
  for (const t of rest) {
    if (isJoker(t, ok)) continue
    const v = valueOf(t, ok)
    for (let d = -2; d <= 2; d++) {
      const n = ((v.num - 1 + d + 13) % 13) + 1
      near[v.color][n] = true
    }
    for (let c = 0; c < 4; c++) near[c][v.num] = true
  }
  const base = meldTiles(rest, ok)
  let outs = 0
  for (let c = 0; c < 4; c++)
    for (let n = 1; n <= 13; n++) {
      if (!near[c][n] || (c === ok.color && n === ok.num)) continue
      const left = 2 - gone[c][n]
      if (left <= 0) continue
      if (meldTiles([...rest, { id: -1, color: c, num: n }], ok) > base) outs += left
    }
  return outs
}

const WIN_WEIGHT = 3
const NEAR_WIN = 11

/** Unseen copies of tiles that would finish a 14-tile hand outright; only worth counting once the hand is close. */
function winningOuts(rest: Tile[], ok: Okey, seen: Tile[]) {
  if (meldTiles(rest, ok) < NEAR_WIN && pairShape(rest, ok) < 6) return 0
  const gone = Array.from({ length: 4 }, () => Array(14).fill(0))
  for (const t of [...rest, ...seen]) if (!t.fake) gone[t.color][t.num]++
  let outs = 0
  for (let c = 0; c < 4; c++)
    for (let n = 1; n <= 13; n++) {
      if (c === ok.color && n === ok.num) continue
      const left = 2 - gone[c][n]
      if (left <= 0) continue
      if (findWinningDiscard([...rest, { id: -1, color: c, num: n }], ok, -1)) outs += left
    }
  return outs
}

function bestAfterDiscard(hand: Tile[], ok: Okey, opts: DiscardOpts) {
  const pool = hand.filter((t) => t.id !== opts.exclude && !isJoker(t, ok))
  const options = pool.length ? pool : hand.filter((t) => t.id !== opts.exclude)
  const rand = opts.rand ?? Math.random
  const ranked = options
    .map((t) => {
      const rest = hand.filter((x) => x.id !== t.id)
      return { t, rest, v: handValue(rest, ok) - feedRisk(t, opts.avoid ?? [], ok) + safeBonus(t, opts.safe, ok) + rand() * 0.05 }
    })
    .sort((a, b) => b.v - a.v)
  if (ranked.length && ranked[0].rest.length === 14)
    for (const r of ranked.slice(0, 4))
      r.v += liveOuts(r.rest, ok, opts.seen ?? []) * OUT_WEIGHT + winningOuts(r.rest, ok, opts.seen ?? []) * WIN_WEIGHT
  let tile = options[0] ?? hand[0]
  let value = -Infinity
  for (const { t, v } of ranked) {
    if (v > value) {
      value = v
      tile = t
    }
  }
  return { tile, value }
}

/** How useful a tile looks to a player who has been collecting `taken` from the floor. */
function feedRisk(t: Tile, taken: Tile[], ok: Okey) {
  const v = valueOf(t, ok)
  let risk = 0
  for (const o of taken) {
    if (isJoker(o, ok)) continue
    const w = valueOf(o, ok)
    const d = Math.abs(w.num - v.num)
    if (w.color === v.color && d === 1) risk += 4.5
    else if (w.color === v.color && d === 2) risk += 3
    else if (w.color === v.color && d === 0) risk += 3
    else if (w.num === v.num) risk += 4
  }
  return Math.min(risk, 11)
}

/** A tile the player already threw away (same tile, or its neighbours in that colour) is unlikely to be picked up. */
function safeBonus(t: Tile, thrown: Tile[] | undefined, ok: Okey) {
  if (!thrown?.length) return 0
  const v = valueOf(t, ok)
  let bonus = 0
  for (const o of thrown) {
    if (isJoker(o, ok)) continue
    const w = valueOf(o, ok)
    if (w.color === v.color && w.num === v.num) bonus += 2
    else if (w.color === v.color && Math.abs(w.num - v.num) === 1) bonus += 0.8
    else if (w.num === v.num) bonus += 0.8
  }
  return Math.min(bonus, 3)
}

export function chooseDiscard(hand: Tile[], ok: Okey, opts: DiscardOpts = {}): Tile {
  return bestAfterDiscard(hand, ok, opts).tile
}

/** Take the floor tile only when the hand after the next discard beats keeping the current one. */
export function wantsDiscard(hand: Tile[], tile: Tile, ok: Okey, seen: Tile[] = [], rand?: () => number) {
  if (isJoker(tile, ok)) return true
  const grown = [...hand, tile]
  if (findWinningDiscard(grown, ok, tile.id)) return true
  if (hand.length !== 14) return tileScore(tile, grown, ok) >= 5.5
  const taken = bestAfterDiscard(grown, ok, { exclude: tile.id, seen, rand }).value
  const kept =
    handValue(hand, ok) + liveOuts(hand, ok, [...seen, tile]) * OUT_WEIGHT + winningOuts(hand, ok, [...seen, tile]) * WIN_WEIGHT
  return taken > kept + 2.5
}

export function sortHand(hand: Tile[], ok: Okey, mode: 'seri' | 'cift'): Tile[] {
  const key = (t: Tile) => {
    if (isJoker(t, ok)) return 10000
    const v = valueOf(t, ok)
    return mode === 'seri' ? v.color * 100 + v.num : v.num * 10 + v.color
  }
  return [...hand].sort((a, b) => key(a) - key(b))
}
