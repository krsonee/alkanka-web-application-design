import 'server-only'
import { rows, sql } from '@/lib/db'
import { getContent } from '@/lib/content'

/**
 * Bot results are reported by the browser in some games, and even a fully checked game can be played
 * with outside help. Nothing is taken from the member here: an unusually high win rate against the
 * bots only stops automatic market delivery and tells the staff, who decide.
 */
export type BotWatchSettings = { on: boolean; days: number; minGames: number; rate: number }

export const BOT_WATCH_KEY = 'bot-watch:settings'
export const BOT_WATCH_DEFAULTS: BotWatchSettings = { on: true, days: 14, minGames: 20, rate: 75 }

export const BOT_WATCH_LIMITS = { days: [1, 90], minGames: [5, 500], rate: [50, 100] } as const

const clamp = (n: unknown, [lo, hi]: readonly [number, number], fallback: number) => {
  const v = Math.round(Number(n))
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback
}

export function cleanBotWatch(raw: Partial<BotWatchSettings> | null | undefined): BotWatchSettings {
  const d = BOT_WATCH_DEFAULTS
  return {
    on: raw?.on !== false,
    days: clamp(raw?.days, BOT_WATCH_LIMITS.days, d.days),
    minGames: clamp(raw?.minGames, BOT_WATCH_LIMITS.minGames, d.minGames),
    rate: clamp(raw?.rate, BOT_WATCH_LIMITS.rate, d.rate),
  }
}

export async function botWatchSettings(): Promise<BotWatchSettings> {
  return cleanBotWatch(await getContent<Partial<BotWatchSettings>>(BOT_WATCH_KEY).catch(() => null))
}

export type BotWatchHit = { game: string; games: number; wins: number; pct: number; profit: number }

const GAME_NAMES: Record<string, string> = {
  tavla: 'Tavla', okey: 'Okey', bilardo: 'Bilardo', 'kafa-topu': 'Kafa Topu', 'kafa-basketbolu': 'Kafa Basketbolu',
}

/** Every game in which the member beat the bots more often than the setting allows, over enough games. */
export async function botWatchHits(userId: string, settings?: BotWatchSettings): Promise<BotWatchHit[]> {
  const s = settings ?? (await botWatchSettings())
  if (!s.on) return []
  const found = await rows<{ game: string; games: string; wins: string; profit: string }>(sql`
    SELECT game, count(*) AS games, count(*) FILTER (WHERE result = 'win') AS wins, COALESCE(sum(delta), 0) AS profit
    FROM game_history
    WHERE user_id = ${userId} AND mode = 'bot'
      AND created_at > now() - make_interval(days => ${s.days})
      AND to_jsonb(game_history) ->> 'quit' IS DISTINCT FROM 'true'
    GROUP BY game`)
  return found
    .map((r) => {
      const games = Number(r.games), wins = Number(r.wins)
      return { game: r.game, games, wins, pct: games ? Math.round((wins / games) * 100) : 0, profit: Number(r.profit) }
    })
    .filter((h) => h.games >= s.minGames && h.pct >= s.rate)
    .sort((a, b) => b.pct - a.pct)
}

export function botWatchText(hits: BotWatchHit[], days: number): string {
  const parts = hits.map((h) => `${GAME_NAMES[h.game] ?? h.game} ${h.games} maçta ${h.wins} galibiyet (%${h.pct}, ${h.profit >= 0 ? '+' : ''}${h.profit.toLocaleString('tr-TR')} KC)`)
  return `Şüpheli: son ${days} günde bota karşı ${parts.join(', ')}. Otomatik teslim durduruldu, oyunlarına bakıp onayla.`
}

/** The note a market request carries when its buyer is flagged, or null. A failure to measure never blocks a purchase. */
export async function botWatchNote(userId: string): Promise<string | null> {
  try {
    const s = await botWatchSettings()
    const hits = await botWatchHits(userId, s)
    return hits.length ? botWatchText(hits, s.days).slice(0, 300) : null
  } catch (e) {
    console.error('[bot-watch] ölçülemedi', e)
    return null
  }
}

/** Members currently over the line, for the staff list. */
export async function listBotWatch(limit = 50): Promise<{ userId: string; userName: string; hits: BotWatchHit[] }[]> {
  const s = await botWatchSettings()
  if (!s.on) return []
  const found = await rows<{ user_id: string; user_name: string; game: string; games: string; wins: string; profit: string }>(sql`
    SELECT user_id, max(user_name) AS user_name, game, count(*) AS games,
      count(*) FILTER (WHERE result = 'win') AS wins, COALESCE(sum(delta), 0) AS profit
    FROM game_history
    WHERE mode = 'bot' AND created_at > now() - make_interval(days => ${s.days})
      AND to_jsonb(game_history) ->> 'quit' IS DISTINCT FROM 'true'
    GROUP BY user_id, game
    HAVING count(*) >= ${s.minGames}
      AND count(*) FILTER (WHERE result = 'win') * 100 >= ${s.rate} * count(*)
    ORDER BY count(*) FILTER (WHERE result = 'win')::float / count(*) DESC
    LIMIT ${limit * 3}`)
  const byUser = new Map<string, { userId: string; userName: string; hits: BotWatchHit[] }>()
  for (const r of found) {
    const games = Number(r.games), wins = Number(r.wins)
    const entry = byUser.get(r.user_id) ?? { userId: r.user_id, userName: r.user_name, hits: [] }
    entry.hits.push({ game: r.game, games, wins, pct: Math.round((wins / games) * 100), profit: Number(r.profit) })
    byUser.set(r.user_id, entry)
  }
  return [...byUser.values()].slice(0, limit)
}

export const botWatchGameName = (game: string) => GAME_NAMES[game] ?? game
