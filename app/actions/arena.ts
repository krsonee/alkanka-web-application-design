'use server'

import { randomInt } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { pool } from '@/lib/db'
import { BOT_GATE_BUSY, withBotPayoutGate } from '@/lib/bot-gate'
import { notifyTable } from '@/lib/pvp/table-events'
import { credit, debit, getBalance, getMember, recordHistory } from '@/lib/member'
import { getArenaSettings } from '@/lib/arena-server'
import { CLIENT_SETTLED } from '@/lib/solo-sessions'
import { MAX_TAVLA_ROLLS, newTavlaSeed, replayTavla, tavlaRoll as tavlaRollAt } from '@/lib/games/tavla-replay'
import { replayOkey } from '@/components/alkanka/arena/okey-replay'
import { ARENA_META, DEFAULT_SCORE_BOT_DAILY_PROFIT, SCORE_BOT_GAMES, botMatchGross, isArenaGame, isStackedBet } from '@/lib/arena'
import {
  bjAct,
  bjActionCost,
  bjCanDouble,
  bjCanSplit,
  bjCanSurrender,
  bjDeal,
  bjNormalize,
  bjPayout,
  bjPublic,
  bjWagered,
  betLabel,
  betReturn,
  validBet,
  type BjAction,
  type BjState,
  type RouletteBet,
} from '@/lib/casino'

const BJ_ACTIONS: BjAction[] = ['hit', 'stand', 'double', 'split', 'surrender', 'insure', 'noInsure']
import { actOnTable, cancelTable, claimTimeout, createTable, getTableRow, joinTable, leaveTable, pausedClock, quickMatchTable, quickSoloTable, startWithBots, tableView } from '@/lib/pvp/tables'
import { joinTournament, leaveTournament } from '@/lib/tournaments'
import { placeLiveBets, withdrawLiveBets } from '@/lib/roulette-live'
import { assertCanPlay, capPayout } from '@/lib/member-limits'
import { assertRateLimit } from '@/lib/rate-limit'
import { sideBetsOf } from '@/lib/arena'
import { actAtTable as bjLiveAct, readyAtTable as bjLiveReady, joinBlackjack as bjLiveJoin, leaveTable as bjLiveLeave, changeTableBet as bjLiveBet, repeatTableBet as bjLiveRepeat, insureAtTable as bjLiveInsure, TABLE_ACTIONS as bjTableActions, type TableAction } from '@/lib/blackjack-live'

type Fail = { ok: false; error: string; retry?: boolean }
const fail = (error: unknown): Fail => {
  const message = error instanceof Error ? error.message : 'Bir hata oluştu.'
  return message === BOT_GATE_BUSY ? { ok: false, error: message, retry: true } : { ok: false, error: message }
}

async function member() {
  const m = await getMember()
  if (!m) throw new Error('Bu işlem için giriş yapmalısın.')
  await assertRateLimit(`game:${m.id}`, 40, 10)
  return m
}

/* ---------------- Bot tables (solo sessions) ---------------- */

const MIN_WIN_SECONDS: Record<string, number> = { tavla: 60, okey: 45, bilardo: 40, 'kafa-topu': 50, 'kafa-basketbolu': 50 }
const SCORE_GAMES = ['kafa-topu', 'kafa-basketbolu']
const MAX_SCORE = 60
/** Score games run a 60 second clock after kick-off; a little slack for a slow phone. */
const MATCH_SECONDS = 55
/** Beyond these a win against the bot is not believable and only the stake goes back. */
const SCORE_SANITY: Record<string, { goals: number; margin: number }> = {
  'kafa-topu': { goals: 15, margin: 10 },
  'kafa-basketbolu': { goals: 45, margin: 35 },
}

function scoreMatches(result: 'win' | 'draw', score?: { for: number; against: number }) {
  if (!score) return false
  const f = Number(score.for)
  const a = Number(score.against)
  if (![f, a].every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_SCORE)) return false
  return result === 'win' ? f > a : f === a
}

export async function startBotGame(game: string, stake: number) {
  try {
    const m = await member()
    if (!isArenaGame(game) || !CLIENT_SETTLED.includes(game)) throw new Error('Geçersiz oyun.')
    const s = (await getArenaSettings())[game]
    if (!s.enabled) throw new Error('Bu oyun şu an kapalı.')
    if (!s.bets.includes(stake)) throw new Error('Geçersiz bahis.')
    await assertCanPlay(m.id)
    await settleNoted(m)
    await pool.query(`UPDATE solo_sessions SET status = 'terk' WHERE user_id = $1 AND game = $2 AND status = 'acik'`, [m.id, game])
    if (!(await debit(m.id, stake, `Bota karşı oyun bahsi (${game})`))) throw new Error('Yetersiz Kanka Coin.')
    // Tavla dice come from the server: the seed never leaves it, and the result is checked by replaying the game.
    // Okey is dealt from a server seed too; the win is paid only after the hand is replayed from it.
    const state =
      game === 'tavla'
        ? JSON.stringify({ seed: newTavlaSeed(), rolls: 0 })
        : game === 'okey'
          ? JSON.stringify({ seed: newTavlaSeed() })
          : null
    const r = await pool.query(
      `INSERT INTO solo_sessions (user_id, game, stake, status, state) VALUES ($1,$2,$3,'acik',$4::jsonb) RETURNING id`,
      [m.id, game, stake, state],
    )
    return { ok: true as const, sessionId: String(r.rows[0].id), balance: await getBalance(m.id) }
  } catch (e) {
    return fail(e)
  }
}

/**
 * Hands out the dice of a tavla bot match one roll at a time. A roll already given can be asked again (a refresh
 * resumes the game); the next one only after the previous was taken, so later rolls cannot be looked up in advance.
 */
export async function tavlaRoll(sessionId: string, index: number) {
  try {
    const m = await member()
    if (!Number.isInteger(index) || index < 0 || index >= MAX_TAVLA_ROLLS) throw new Error('Geçersiz zar isteği.')
    const r = await pool.query(
      `UPDATE solo_sessions
          SET state = state || jsonb_build_object('rolls', GREATEST((state->>'rolls')::int, $3::int + 1))
        WHERE id = $1 AND user_id = $2 AND status = 'acik' AND game = 'tavla'
          AND state ? 'seed' AND (state->>'rolls')::int >= $3::int
        RETURNING state->>'seed' AS seed`,
      [sessionId, m.id, index],
    )
    const seed = r.rows[0]?.seed as string | undefined
    if (!seed) throw new Error('Zar alınamadı, oyun oturumu bulunamadı.')
    return { ok: true as const, dice: tavlaRollAt(seed, index) }
  } catch (e) {
    return fail(e)
  }
}

/** The seed an okey bot hand is dealt from, for the player's own open session only. */
export async function okeySeed(sessionId: string) {
  try {
    const m = await member()
    const r = await pool.query(
      `SELECT state->>'seed' AS seed FROM solo_sessions WHERE id = $1 AND user_id = $2 AND status = 'acik' AND game = 'okey'`,
      [sessionId, m.id],
    )
    const seed = r.rows[0]?.seed as string | undefined
    if (!seed) throw new Error('Masa bulunamadı.')
    return { ok: true as const, seed }
  } catch (e) {
    return fail(e)
  }
}

/** Flags the session once the match itself kicks off; until then leaving refunds the stake. */
export async function markBotGameStarted(sessionId: string) {
  try {
    const m = await member()
    await pool.query(
      `UPDATE solo_sessions
          SET state = COALESCE(state, '{}'::jsonb)
            || jsonb_build_object('started', true, 'kickoff', COALESCE(state->'kickoff', to_jsonb(floor(extract(epoch FROM now()))::bigint)))
        WHERE id = $1 AND user_id = $2 AND status = 'acik'`,
      [sessionId, m.id],
    )
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

/** Refunds a full-screen match that was left on the character screen, before kick-off. */
export async function cancelBotGame(sessionId: string) {
  try {
    const m = await member()
    const r = await pool.query(
      `UPDATE solo_sessions SET status = 'iptal'
        WHERE id = $1 AND user_id = $2 AND status = 'acik' AND tournament_id IS NULL
          AND game = ANY($3::text[]) AND COALESCE(state->>'started', '') <> 'true'
          AND created_at > now() - interval '2 minutes'
        RETURNING stake`,
      [sessionId, m.id, SCORE_GAMES],
    )
    const row = r.rows[0]
    if (!row) {
      const open = await pool.query(`SELECT 1 FROM solo_sessions WHERE id = $1 AND user_id = $2 AND status = 'acik'`, [sessionId, m.id])
      if (open.rowCount) return { ok: false as const, error: 'Maç başladığı için bahis iade edilemez.', started: true as const }
      throw new Error('Oyun oturumu bulunamadı.')
    }
    const refund = Number(row.stake)
    await credit(m.id, refund, 'Bota karşı oyun: bahis iadesi')
    return { ok: true as const, refund, balance: await getBalance(m.id) }
  } catch (e) {
    return fail(e)
  }
}

/** `left` says the player got up from the table instead of playing the match out. */
export async function finishBotGame(
  sessionId: string,
  result: 'win' | 'loss' | 'draw',
  score?: { for: number; against: number },
  left = false,
  proof?: unknown,
) {
  let m: Awaited<ReturnType<typeof member>>
  try {
    m = await member()
  } catch (e) {
    return fail(e)
  }
  return settleBotSession(m, sessionId, result, score, left, proof)
}

type Score = { for: number; against: number }

function validScore(score: unknown): Score | null {
  const s = score as Partial<Score> | null | undefined
  const f = Number(s?.for)
  const a = Number(s?.against)
  return [f, a].every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_SCORE) ? { for: f, against: a } : null
}

const scoreResult = (s: Score): 'win' | 'loss' | 'draw' => (s.for > s.against ? 'win' : s.for === s.against ? 'draw' : 'loss')

/**
 * Notes the final whistle of a score game the moment it blows, before the player presses anything on the
 * result card. A player who closes the tab on that card is then still paid from this note.
 */
export async function noteBotEnd(sessionId: string, score: Score) {
  try {
    const m = await member()
    const s = validScore(score)
    if (!s) throw new Error('Geçersiz skor.')
    await pool.query(
      `UPDATE solo_sessions
          SET state = COALESCE(state, '{}'::jsonb) || jsonb_build_object('final', jsonb_build_object('for', $3::int, 'against', $4::int))
        WHERE id = $1 AND user_id = $2 AND status = 'acik' AND game = ANY($5::text[]) AND state->>'started' = 'true'
          AND (state->>'kickoff')::numeric <= extract(epoch FROM now()) - $6`,
      [sessionId, m.id, s.for, s.against, SCORE_GAMES, MATCH_SECONDS],
    )
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

/** Pays out score games whose final whistle was noted but whose result never came back. */
async function settleNoted(m: Awaited<ReturnType<typeof member>>) {
  const r = await pool.query(
    `SELECT id, state->'final' AS final FROM solo_sessions
      WHERE user_id = $1 AND status = 'acik' AND state ? 'final' AND game = ANY($2::text[])
      ORDER BY created_at LIMIT 5`,
    [m.id, SCORE_GAMES],
  )
  let settled = 0
  for (const row of r.rows) {
    const s = validScore(row.final)
    if (!s) continue
    const res = await settleBotSession(m, String(row.id), scoreResult(s), s)
    if (res.ok) settled++
  }
  return settled
}

export async function settleNotedBotGames() {
  try {
    const m = await member()
    const settled = await settleNoted(m)
    return { ok: true as const, settled, balance: settled ? await getBalance(m.id) : null }
  } catch (e) {
    return fail(e)
  }
}

async function settleBotSession(
  m: Awaited<ReturnType<typeof member>>,
  sessionId: string,
  result: 'win' | 'loss' | 'draw',
  score?: Score,
  left = false,
  proof?: unknown,
) {
  try {
    // The session is closed inside the gate too: when the gate cannot be had, the session stays open and the
    // result can be sent again instead of the stake being lost.
    return await withBotPayoutGate([m.id], async () => {
      // A final whistle already noted for this match wins over a late "left the table" or a lost result.
      const noted = await pool.query(
        `SELECT state->'final' AS final, extract(epoch FROM now()) - (state->>'kickoff')::numeric AS played
           FROM solo_sessions WHERE id = $1 AND user_id = $2 AND status = 'acik' AND game = ANY($3::text[])`,
        [sessionId, m.id, SCORE_GAMES],
      )
      const played = noted.rows[0]?.played == null ? null : Number(noted.rows[0].played)
      const whistle = validScore(noted.rows[0]?.final)
      if (whistle) {
        score = whistle
        result = scoreResult(whistle)
        left = false
      }
      const seeded = await pool.query(
        `SELECT game, state->>'seed' AS seed FROM solo_sessions WHERE id = $1 AND user_id = $2 AND status = 'acik' AND game IN ('tavla', 'okey')`,
        [sessionId, m.id],
      )
      const seededGame = seeded.rows[0]?.game as string | undefined
      const tavlaSeed = seededGame === 'tavla' ? ((seeded.rows[0]?.seed as string | null) ?? null) : null
      const okeySeedValue = seededGame === 'okey' ? ((seeded.rows[0]?.seed as string | null) ?? null) : null
      const r = await pool.query(
        `UPDATE solo_sessions SET status = 'bitti', state = $3::jsonb WHERE id = $1 AND user_id = $2 AND status = 'acik'
         RETURNING game, stake, extract(epoch FROM now() - created_at) AS secs`,
        [sessionId, m.id, JSON.stringify({ result, score: score ?? null })],
      )
      const row = r.rows[0]
      if (!row) {
        // The same result sent again after a dropped answer: hand back what was already booked instead of an error.
        const done = await pool.query(
          `SELECT g.result, g.stake + g.delta AS payout FROM solo_sessions s
             JOIN game_history g ON g.user_id = s.user_id AND g.game = s.game AND g.mode = 'bot' AND g.created_at >= s.created_at
            WHERE s.id = $1 AND s.user_id = $2 AND s.status = 'bitti'
            ORDER BY g.created_at ASC LIMIT 1`,
          [sessionId, m.id],
        )
        const prev = done.rows[0]
        if (!prev) throw new Error('Oyun oturumu bulunamadı.')
        return {
          ok: true as const,
          result: String(prev.result) as 'win' | 'loss' | 'draw',
          payout: Math.max(0, Number(prev.payout)),
          note: undefined as string | undefined,
          balance: await getBalance(m.id),
        }
      }
      const game = String(row.game) as keyof typeof ARENA_META
      const stake = Number(row.stake)
      let final: 'win' | 'loss' | 'draw' = result === 'win' || result === 'draw' ? result : 'loss'
      let note: string | undefined
      // A win sooner than a real match can be is not paid, but it is not a loss either: the stake goes back.
      let voided = final === 'win' && Number(row.secs) < (MIN_WIN_SECONDS[game] ?? 30)
      if (voided) {
        final = 'draw'
        note = 'Oyun çok kısa sürdüğü için galibiyet sayılmadı, bahsin iade edildi.'
      }
      if (!voided && final === 'win' && tavlaSeed) {
        // The browser only claims the win; the server plays the game again from its own dice and the move log.
        const replay = replayTavla(tavlaSeed, (proof as { log?: unknown } | null | undefined)?.log)
        if (replay.outcome === 'win') {
          score = { for: 15, against: replay.against }
        } else {
          voided = true
          final = 'draw'
          score = undefined
          note = 'Hamle kaydı oyunla uyuşmadığı için galibiyet sayılmadı, bahsin iade edildi.'
          console.warn('[tavla-replay] galibiyet doğrulanamadı', { sessionId, user: m.id, outcome: replay.outcome })
        }
      }
      if (!voided && final === 'win' && okeySeedValue) {
        // The browser only claims the finish and its factor; the server deals again and replays every turn.
        const replay = replayOkey(okeySeedValue, (proof as { log?: unknown } | null | undefined)?.log)
        if (replay.outcome === 'win') {
          score = { for: replay.mult, against: 0 }
        } else {
          voided = true
          final = 'draw'
          score = undefined
          note = 'El kaydı oyunla uyuşmadığı için galibiyet sayılmadı, bahsin iade edildi.'
          console.warn('[okey-replay] galibiyet doğrulanamadı', { sessionId, user: m.id, outcome: replay.outcome })
        }
      }
      if (!voided && final === 'win' && SCORE_GAMES.includes(game)) {
        // The browser reports the score, so the server holds it to the match clock it started itself.
        const limit = SCORE_SANITY[game]
        const tooSoon = played == null || played < MATCH_SECONDS
        const unreal = !!score && !!limit && (score.for > limit.goals || score.for - score.against > limit.margin)
        if (tooSoon || unreal) {
          voided = true
          final = 'draw'
          note = tooSoon
            ? 'Maç süresi dolmadan gelen galibiyet sayılmadı, bahsin iade edildi.'
            : 'Bu skor bota karşı gerçekçi bulunmadı, galibiyet sayılmadı, bahsin iade edildi.'
        }
      }
      if (!voided && final !== 'loss' && SCORE_GAMES.includes(game) && !scoreMatches(final, score)) {
        final = 'loss'
        note = 'Skor doğrulanamadığı için sonuç kabul edilmedi.'
      }
      const s = (await getArenaSettings())[game]
      let gross = botMatchGross(game, s, stake, final, score)
      if (gross > stake) {
        // A running campaign multiplies the profit only, never the returned stake.
        const { boostedBy, multLabel } = await import('@/lib/boosts')
        const lift = await boostedBy('arena', gross - stake)
        if (lift.mult > 1) {
          gross = stake + lift.amount
          note = `Kampanya çarpanı ${multLabel(lift.mult)} işledi: kârın ${lift.amount.toLocaleString('tr-TR')} KC oldu.`
        }
      }
      if (gross > stake && SCORE_BOT_GAMES.includes(game)) {
        // Runs inside the payout gate, so two results sent at once cannot both fit under the cap.
        // The two head games share one cap; billiards keeps its own.
        const cap = s.botDailyProfit ?? DEFAULT_SCORE_BOT_DAILY_PROFIT
        const capped = SCORE_GAMES.includes(game) ? SCORE_GAMES : [game]
        const today = await pool.query(
          `SELECT COALESCE(sum(delta), 0)::bigint AS won FROM game_history
            WHERE user_id = $1 AND mode = 'bot' AND game = ANY($2::text[])
              AND created_at >= (date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul')`,
          [m.id, capped],
        )
        const room = Math.max(0, cap - Number(today.rows[0]?.won ?? 0))
        if (gross - stake > room) {
          gross = stake + room
          note = room
            ? `Bu oyunlarda bota karşı günlük kâr sınırına ulaştın: bu maçtan ${room.toLocaleString('tr-TR')} KC kâr aldın.`
            : 'Bu oyunlarda bota karşı günlük kâr sınırı doldu: bahsin iade edildi. Yarın yeniden kazanabilirsin.'
        }
      }
      const payout = await capPayout(m.id, stake, gross)
      if (payout) await credit(m.id, payout, 'Bota karşı oyun ödemesi')
      // A match the player got up from, or one over sooner than a real match can be, is booked but is not a game played.
      const quit = voided || (final !== 'win' && (left === true || Number(row.secs) < (MIN_WIN_SECONDS[game] ?? 30) / 2))
      await recordHistory({
        userId: m.id,
        userName: m.name,
        game,
        mode: 'bot',
        opponent: 'Alkanka Bot',
        stake,
        result: final,
        delta: payout - stake,
        score: score ? score.for : null,
        quit,
      })
      return { ok: true as const, result: final, payout, note, balance: await getBalance(m.id) }
    })
  } catch (e) {
    return fail(e)
  }
}

/* ---------------- Blackjack (server RNG) ---------------- */

async function settleBlackjack(m: { id: string; name: string }, id: string, state: BjState, stake: number) {
  const wagered = bjWagered(state)
  const payout = await capPayout(m.id, wagered, bjPayout(state))
  if (payout) await credit(m.id, payout, 'Blackjack ödemesi')
  const result = payout > wagered ? 'win' : payout === wagered ? 'draw' : 'loss'
  await recordHistory({ userId: m.id, userName: m.name, game: 'blackjack', mode: 'bot', opponent: 'Krupiye', stake: wagered, result, delta: payout - wagered, tableId: id })
  void stake
}

export async function blackjackDeal(stake: number) {
  try {
    const m = await member()
    const s = (await getArenaSettings()).blackjack
    if (!s.enabled) throw new Error('Blackjack şu an kapalı.')
    if (!isStackedBet(stake, s.bets)) throw new Error('Geçersiz bahis.')
    await assertCanPlay(m.id)
    if (!(await debit(m.id, stake, 'Blackjack bahsi'))) throw new Error('Yetersiz Kanka Coin.')
    const state = bjDeal(stake)
    const r = await pool.query(`INSERT INTO solo_sessions (user_id, game, stake, status, state) VALUES ($1,'blackjack',$2,$3,$4::jsonb) RETURNING id`, [
      m.id,
      stake,
      state.phase === 'done' ? 'bitti' : 'acik',
      JSON.stringify(state),
    ])
    const id = String(r.rows[0].id)
    if (state.phase === 'done') await settleBlackjack(m, id, state, stake)
    return { ok: true as const, id, hand: bjPublic(state), balance: await getBalance(m.id) }
  } catch (e) {
    return fail(e)
  }
}

export async function blackjackAct(id: string, action: BjAction) {
  try {
    const m = await member()
    if (!BJ_ACTIONS.includes(action)) throw new Error('Geçersiz hamle.')
    const r = await pool.query(`SELECT * FROM solo_sessions WHERE id = $1 AND user_id = $2 AND game = 'blackjack' AND status = 'acik'`, [id, m.id])
    const row = r.rows[0]
    if (!row) throw new Error('El bulunamadı.')
    const prev = bjNormalize(row.state as BjState)
    if (action === 'double' && !bjCanDouble(prev)) throw new Error('Sadece ilk iki kartta ikiye katlayabilirsin.')
    if (action === 'split' && !bjCanSplit(prev)) throw new Error('Sadece aynı değerdeki iki kart bölünebilir.')
    if (action === 'surrender' && !bjCanSurrender(prev)) throw new Error('Teslim olmak sadece ilk iki kartta mümkün.')
    if ((action === 'insure' || action === 'noInsure') !== (prev.phase === 'insurance')) throw new Error('Bu hamle şu an yapılamaz.')
    const cost = bjActionCost(prev, action)
    if (cost && !(await debit(m.id, cost, 'Blackjack hamlesi'))) throw new Error('Bu hamle için yeterli KC yok.')
    const state = bjAct(prev, action)
    // Only applies on top of the exact state this action was computed from, so two parallel taps can't both charge.
    const upd = await pool.query(
      `UPDATE solo_sessions SET state = $3::jsonb, status = $4 WHERE id = $1 AND user_id = $2 AND status = 'acik' AND state = $5::jsonb RETURNING id`,
      [id, m.id, JSON.stringify(state), state.phase === 'done' ? 'bitti' : 'acik', JSON.stringify(row.state)],
    )
    if (!upd.rowCount) {
      if (cost) await credit(m.id, cost, 'Blackjack hamle iadesi')
      throw new Error('El zaten bitti.')
    }
    if (state.phase === 'done') await settleBlackjack(m, id, state, Number(row.stake))
    return { ok: true as const, id, hand: bjPublic(state), balance: await getBalance(m.id) }
  } catch (e) {
    return fail(e)
  }
}

export async function joinBlackjackTable(bet: number, prefer?: number | null, side?: { pairs?: number; t213?: number }, seat?: number | null, fresh?: boolean) {
  try {
    const m = await member()
    const s = (await getArenaSettings()).blackjack
    if (!s.enabled) throw new Error('Blackjack şu an kapalı.')
    await assertCanPlay(m.id)
    const preferred = Number.isInteger(prefer) && prefer! > 0 ? prefer! : null
    const preferredSeat = preferred && Number.isInteger(seat) && seat! > 0 ? seat! : null
    const res = await bjLiveJoin(m, bet, s.bets, preferred, { pairs: Number(side?.pairs) || 0, t213: Number(side?.t213) || 0 }, preferredSeat, fresh === true, sideBetsOf(s))
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function readyBlackjackTable() {
  try {
    const m = await member()
    const res = await bjLiveReady(m)
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function leaveBlackjackTable() {
  try {
    const m = await member()
    const res = await bjLiveLeave(m)
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function changeBlackjackBet(bet: number, side?: { pairs?: number; t213?: number }) {
  try {
    const m = await member()
    const s = (await getArenaSettings()).blackjack
    const sides = side ? { pairs: Number(side.pairs) || 0, t213: Number(side.t213) || 0 } : undefined
    const res = await bjLiveBet(m, Number(bet), s.bets, sides, sideBetsOf(s))
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function repeatBlackjackBet() {
  try {
    const m = await member()
    const s = (await getArenaSettings()).blackjack
    const res = await bjLiveRepeat(m, s.bets, sideBetsOf(s))
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function insureBlackjackTable(take: boolean) {
  try {
    const m = await member()
    const res = await bjLiveInsure(m, take === true)
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function actBlackjackTable(action: TableAction) {
  try {
    const m = await member()
    if (!bjTableActions.includes(action)) throw new Error('Geçersiz hamle.')
    const res = await bjLiveAct(m, action)
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

/* ---------------- Roulette (server RNG) ---------------- */

export async function spinRoulette(bets: RouletteBet[]) {
  try {
    const m = await member()
    const s = (await getArenaSettings()).rulet
    if (!s.enabled) throw new Error('Rulet şu an kapalı.')
    if (!Array.isArray(bets) || bets.length === 0 || bets.length > 20) throw new Error('En az bir bahis koy.')
    const max = Math.max(...s.bets)
    if (!bets.every(validBet) || bets.some((b) => b.amount > max)) throw new Error('Geçersiz bahis.')
    const total = bets.reduce((a, b) => a + b.amount, 0)
    await assertCanPlay(m.id)
    if (!(await debit(m.id, total, 'Rulet bahsi'))) throw new Error('Yetersiz Kanka Coin.')
    const n = randomInt(37)
    const returned = await capPayout(m.id, total, bets.reduce((a, b) => a + betReturn(b, n), 0))
    if (returned) await credit(m.id, returned, 'Rulet ödemesi')
    await recordHistory({
      userId: m.id,
      userName: m.name,
      game: 'rulet',
      mode: 'bot',
      opponent: `Sayı ${n} - ${bets.map(betLabel).join(', ').slice(0, 60)}`,
      stake: total,
      result: returned > total ? 'win' : returned === total ? 'draw' : 'loss',
      delta: returned - total,
      score: n,
    })
    return { ok: true as const, number: n, returned, total, balance: await getBalance(m.id) }
  } catch (e) {
    return fail(e)
  }
}

export async function placeLiveRouletteBets(bets: RouletteBet[]) {
  try {
    const m = await member()
    const s = (await getArenaSettings()).rulet
    if (!s.enabled) throw new Error('Rulet şu an kapalı.')
    await assertCanPlay(m.id)
    const r = await placeLiveBets(m, bets, Math.max(...s.bets) * 10)
    return { ok: true as const, ...r }
  } catch (e) {
    return fail(e)
  }
}

export async function withdrawLiveRouletteBets(bets?: RouletteBet[]) {
  try {
    const m = await member()
    const r = await withdrawLiveBets(m, bets)
    return { ok: true as const, ...r }
  } catch (e) {
    return fail(e)
  }
}

/* ---------------- Player tables ---------------- */

export async function openTable(game: string, stake: number, options?: { seats?: number; team?: boolean; bots?: number; rounds?: number; variant?: string; extras?: string[] }) {
  try {
    const m = await member()
    await assertCanPlay(m.id)
    const id = await createTable(m, game, stake, options)
    revalidatePath('/oyunlar/masalar')
    return { ok: true as const, id }
  } catch (e) {
    return fail(e)
  }
}

/** "Bota karşı hemen oyna": every other seat is a bot, so the table is already running when this returns. */
export async function playBotsNow(
  game: string,
  stake: number,
  rules?: { seats?: number; team?: boolean; rounds?: number; variant?: string; extras?: string[] },
) {
  try {
    const m = await member()
    await assertCanPlay(m.id)
    const id = await quickSoloTable(m, game, stake, rules)
    return { ok: true as const, id }
  } catch (e) {
    return fail(e)
  }
}

/** "Hemen eşleş": sits at a waiting table with this stake, or opens one and waits for a rival. */
export async function matchNow(game: string, stake: number) {
  try {
    const m = await member()
    await assertCanPlay(m.id)
    const res = await quickMatchTable(m, game, stake)
    if (res.joined) await notifyTable(res.id)
    revalidatePath('/oyunlar/masalar')
    return { ok: true as const, ...res }
  } catch (e) {
    return fail(e)
  }
}

export async function sitAtTable(id: string, expectedStake?: number) {
  try {
    const m = await member()
    await assertCanPlay(m.id)
    await joinTable(m, id, typeof expectedStake === 'number' && Number.isFinite(expectedStake) ? expectedStake : undefined)
    await notifyTable(id)
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

export async function closeTable(id: string) {
  try {
    const m = await member()
    await cancelTable(id, { byUser: m.id })
    await notifyTable(id)
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

export async function inviteToTable(id: string) {
  try {
    const m = await member()
    const { headers } = await import('next/headers')
    const { sendTableInvite } = await import('@/lib/table-invite')
    const h = await headers()
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? h.get('x-forwarded-host') ?? h.get('host') ?? 'alkanka.com'
    return await sendTableInvite(m, id, `https://${host}`)
  } catch (e) {
    return fail(e)
  }
}

export async function playMove(id: string, version: number, action: { type: string; [k: string]: unknown }) {
  try {
    const m = await member()
    await actOnTable(m, id, version, action)
    // Hand the fresh table back so the client skips a second round trip before unlocking.
    const t = await getTableRow(id)
    await notifyTable(id, t?.version)
    if (!t) return { ok: true as const, view: null }
    const clock = t.status === 'oynaniyor' ? await pausedClock(t.updatedAt) : { updatedAt: t.updatedAt, paused: false }
    return { ok: true as const, view: { ...tableView(t, m.id), ...clock } }
  } catch (e) {
    return fail(e)
  }
}

export async function leaveGameTable(id: string) {
  try {
    await leaveTable(await member(), id)
    await notifyTable(id)
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

export async function startTableWithBots(id: string) {
  try {
    await startWithBots(await member(), id)
    await notifyTable(id)
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

export async function claimTableTimeout(id: string) {
  try {
    await claimTimeout(await member(), id)
    await notifyTable(id)
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

/* ---------------- Tournaments ---------------- */

export async function enterTournament(id: number) {
  try {
    await joinTournament(await member(), id)
    revalidatePath('/turnuvalar')
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}

export async function exitTournament(id: number) {
  try {
    await leaveTournament(await member(), id)
    revalidatePath('/turnuvalar')
    return { ok: true as const }
  } catch (e) {
    return fail(e)
  }
}
