import {
  chooseDiscard,
  createDeck,
  findWinningDiscard,
  finishMultiplier,
  okeyFrom,
  sortHand,
  wantsDiscard,
  winningKindFor,
  type Okey,
  type Tile,
} from './okey-engine'

/**
 * Shared by the bot table and the server: the deal and every bot decision follow from one seed, so the server can
 * play a whole hand again from the player's moves and pay only a finish that really happened.
 */

export type OkeyMove = { d?: 'deck' | 'pile'; t: number }

export type OkeyState = {
  deck: Tile[]
  indicator: Tile
  okey: Okey
  hands: Tile[][]
  discards: Tile[][]
  /** Tiles the player took from the floor: public, so the bot before the player can avoid feeding the same shape. */
  taken?: Tile[]
}

/** Upper bound on player turns in one hand: 106 tiles cannot last longer, this only stops a hostile log. */
export const MAX_OKEY_TURNS = 120

function hashSeed(text: string) {
  let h = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return (h ^= h >>> 16) >>> 0
  }
}

/** A deterministic stream of numbers in [0, 1) for one label of one seed. */
export function seededRand(seed: string, label: string): () => number {
  const next = hashSeed(`${seed}:${label}`)
  let a = next()
  let b = next()
  let c = next()
  let d = next()
  return () => {
    a >>>= 0
    b >>>= 0
    c >>>= 0
    d >>>= 0
    let t = (a + b) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    d = (d + 1) | 0
    t = (t + d) | 0
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
}

export function okeyDeal(rand: () => number = Math.random): OkeyState {
  const deck = createDeck(rand)
  const idx = deck.findIndex((t) => !t.fake)
  const indicator = deck.splice(idx, 1)[0]
  const okey = okeyFrom(indicator)
  const hands = [deck.splice(0, 15), deck.splice(0, 14), deck.splice(0, 14), deck.splice(0, 14)]
  hands[0] = sortHand(hands[0], okey, 'seri')
  return { deck, indicator, okey, hands, discards: [[], [], [], []] }
}

export const seededDeal = (seed: string) => okeyDeal(seededRand(seed, 'deal'))

/** The noise of bot `bot` after the player's `turn`-th discard; `null` seed means a practice hand. */
export const botRand = (seed: string | null | undefined, turn: number, bot: number) =>
  seed ? seededRand(seed, `bot:${turn}:${bot}`) : Math.random

export type BotStep =
  | { kind: 'played'; state: OkeyState }
  | { kind: 'win'; state: OkeyState; tile: Tile; rest: Tile[]; finish: 'seri' | 'cift' }
  | { kind: 'empty' }

/** One bot turn: take the floor tile or draw, then discard, or finish when the hand closes. */
export function botStep(state: OkeyState, bot: number, rand: () => number): BotStep {
  const h = [...state.hands[bot]]
  const prevPile = state.discards[bot - 1]
  const top = prevPile[prevPile.length - 1]
  let deck = state.deck
  let discards = state.discards
  if (top && wantsDiscard(h, top, state.okey, state.discards.flat(), rand)) {
    h.push(top)
    discards = discards.map((d, i) => (i === bot - 1 ? d.slice(0, -1) : d))
  } else {
    if (!deck.length) return { kind: 'empty' }
    deck = [...deck]
    h.push(deck.pop()!)
  }
  const win = findWinningDiscard(h, state.okey)
  const guard = bot === 3 ? { avoid: state.taken ?? [], safe: discards[0] } : {}
  const out = win ? win.tile : chooseDiscard(h, state.okey, { seen: discards.flat(), rand, ...guard })
  const rest = h.filter((t) => t.id !== out.id)
  const next: OkeyState = {
    ...state,
    deck,
    hands: state.hands.map((x, i) => (i === bot ? rest : x)),
    discards: discards.map((d, i) => (i === bot ? [...d, out] : d)),
  }
  return win ? { kind: 'win', state: next, tile: win.tile, rest, finish: win.kind } : { kind: 'played', state: next }
}

export type OkeyReplay =
  | { outcome: 'win'; mult: number; kind: 'seri' | 'cift' }
  | { outcome: 'loss' }
  | { outcome: 'draw' }
  | { outcome: 'unfinished' }
  | { outcome: 'invalid'; turn: number }

const asMove = (raw: unknown, first: boolean): OkeyMove | null => {
  const x = raw as Partial<OkeyMove> | null
  if (!x || typeof x !== 'object' || !Number.isInteger(x.t)) return null
  if (first ? x.d !== undefined : x.d !== 'deck' && x.d !== 'pile') return null
  return { d: x.d, t: Number(x.t) }
}

/**
 * Plays the hand again from the seed: the deal, every bot turn and every draw come from the server's own copy, and
 * each move of the player must be possible on the table it was made on. Only a hand the player closed here is a win.
 */
export function replayOkey(seed: string, log: unknown): OkeyReplay {
  if (!Array.isArray(log) || log.length > MAX_OKEY_TURNS) return { outcome: 'invalid', turn: 0 }
  let state = seededDeal(seed)
  for (let turn = 0; turn < log.length; turn++) {
    const move = asMove(log[turn], turn === 0)
    if (!move) return { outcome: 'invalid', turn }
    let hand = state.hands[0]
    if (move.d === 'deck') {
      if (!state.deck.length) return { outcome: 'invalid', turn }
      const deck = [...state.deck]
      hand = [...hand, deck.pop()!]
      state = { ...state, deck }
    } else if (move.d === 'pile') {
      const pile = state.discards[3]
      if (!pile.length) return { outcome: 'invalid', turn }
      hand = [...hand, pile[pile.length - 1]]
      state = {
        ...state,
        taken: [...(state.taken ?? []), pile[pile.length - 1]],
        discards: state.discards.map((d, i) => (i === 3 ? d.slice(0, -1) : d)),
      }
    }
    const tile = hand.find((t) => t.id === move.t)
    if (!tile) return { outcome: 'invalid', turn }
    const closing = winningKindFor(hand, tile.id, state.okey)
    if (closing) {
      if (turn !== log.length - 1) return { outcome: 'invalid', turn }
      return { outcome: 'win', kind: closing, mult: finishMultiplier(tile, closing, state.okey) }
    }
    state = {
      ...state,
      hands: [hand.filter((t) => t.id !== tile.id), ...state.hands.slice(1)],
      discards: state.discards.map((d, i) => (i === 0 ? [...d, tile] : d)),
    }
    for (let bot = 1; bot <= 3; bot++) {
      const step = botStep(state, bot, botRand(seed, turn + 1, bot))
      if (step.kind === 'empty') return turn === log.length - 1 ? { outcome: 'draw' } : { outcome: 'invalid', turn }
      if (step.kind === 'win') return turn === log.length - 1 ? { outcome: 'loss' } : { outcome: 'invalid', turn }
      state = step.state
    }
  }
  return { outcome: 'unfinished' }
}
