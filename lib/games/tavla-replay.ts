import { createHmac, randomBytes } from 'node:crypto'
import {
  applyMove,
  botPlan,
  initialBoard,
  legalMoves,
  spendDie,
  winKind,
  type Board,
  type Move,
  type WinKind,
} from '@/components/alkanka/arena/tavla-engine'

/** Upper bound on turns in one game; a real game is far shorter, this only stops a hostile log. */
const MAX_TURNS = 600
/** Upper bound on rolls the server hands out for one game. */
export const MAX_TAVLA_ROLLS = MAX_TURNS + 1

export const newTavlaSeed = () => randomBytes(32).toString('hex')

function die(seed: string, label: string) {
  for (let k = 0; ; k++) {
    const bytes = createHmac('sha256', seed).update(`${label}:${k}`).digest()
    for (const b of bytes) if (b < 252) return (b % 6) + 1
  }
}

/**
 * The dice of one game, fixed by the seed. Roll 0 is the opening roll: two different dice, the player's first.
 * Every later roll belongs to whoever is on turn, in order, doubles played four times.
 */
export function tavlaRoll(seed: string, index: number): number[] {
  if (index === 0) {
    for (let k = 0; ; k++) {
      const mine = die(seed, `open:${k}:p`)
      const theirs = die(seed, `open:${k}:b`)
      if (mine !== theirs) return [mine, theirs]
    }
  }
  const a = die(seed, `roll:${index}:a`)
  const b = die(seed, `roll:${index}:b`)
  return a === b ? [a, a, a, a] : [a, b]
}

export type TavlaReplay =
  | { outcome: 'win'; kind: WinKind; against: number }
  | { outcome: 'loss' }
  | { outcome: 'unfinished' }
  | { outcome: 'invalid'; turn: number }

const asMove = (m: unknown): Pick<Move, 'from' | 'to' | 'die'> | null => {
  const x = m as Partial<Move> | null
  if (!x || typeof x !== 'object') return null
  const fromOk = x.from === 'bar' || (Number.isInteger(x.from) && Number(x.from) >= 0 && Number(x.from) < 24)
  const toOk = x.to === 'off' || (Number.isInteger(x.to) && Number(x.to) >= 0 && Number(x.to) < 24)
  if (!fromOk || !toOk || !Number.isInteger(x.die) || Number(x.die) < 1 || Number(x.die) > 6) return null
  return { from: x.from as Move['from'], to: x.to as Move['to'], die: Number(x.die) }
}

/**
 * Plays the whole game again on the server: the dice come from the seed, the bot plays with the same code as the
 * table, and every move of the player must be legal on the board it was played on. Only a game the player really
 * won here is a win; what the browser says about the result does not count.
 */
export function replayTavla(seed: string, log: unknown): TavlaReplay {
  if (!Array.isArray(log) || log.length > MAX_TURNS) return { outcome: 'invalid', turn: 0 }
  let board: Board = initialBoard()
  const [mine, theirs] = tavlaRoll(seed, 0)
  let dice = [Math.max(mine, theirs), Math.min(mine, theirs)]
  let turn: 'p' | 'b' = mine > theirs ? 'p' : 'b'
  let next = 1
  let played = 0
  for (let step = 0; step < MAX_TURNS * 2; step++) {
    if (turn === 'p') {
      const seq = log[played]
      if (seq === undefined) return { outcome: 'unfinished' }
      if (!Array.isArray(seq) || seq.length > 4) return { outcome: 'invalid', turn: played }
      played++
      let left = dice
      for (const raw of seq) {
        const m = asMove(raw)
        const legal = m ? legalMoves(board, 'p', left).find((x) => x.from === m.from && x.to === m.to && x.die === m.die) : undefined
        if (!legal) return { outcome: 'invalid', turn: played - 1 }
        board = applyMove(board, 'p', legal)
        left = spendDie(left, legal.die)
        if (board.off.p === 15) {
          return played === log.length ? { outcome: 'win', kind: winKind(board, 'p'), against: board.off.b } : { outcome: 'invalid', turn: played }
        }
      }
      // A turn ends only when no die is left or none of them can be played, the same rule as the table.
      if (left.length && legalMoves(board, 'p', left).length) return { outcome: 'invalid', turn: played - 1 }
      turn = 'b'
    } else {
      for (const m of botPlan(board, dice)) {
        board = applyMove(board, 'b', m)
        if (board.off.b === 15) return { outcome: 'loss' }
      }
      turn = 'p'
    }
    dice = tavlaRoll(seed, next++)
  }
  return { outcome: 'invalid', turn: played }
}
