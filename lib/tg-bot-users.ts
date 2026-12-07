import 'server-only'
import { rows, sql } from '@/lib/db'

/**
 * Everyone who wrote to one of our bots in private (pressed /start, tapped a button), per bot.
 * A bot may only message people who opened a chat with it, so "all bots" DMs go out bot by bot from here.
 */
let ready: Promise<unknown> | null = null
export function ensureBotUsers() {
  ready ??= (async () => {
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_bot_users (
      id bigserial PRIMARY KEY,
      bot_id int NOT NULL,
      tg_id bigint NOT NULL,
      username text,
      blocked boolean NOT NULL DEFAULT false,
      off boolean NOT NULL DEFAULT false,
      first_seen timestamptz NOT NULL DEFAULT now(),
      last_seen timestamptz NOT NULL DEFAULT now(),
      UNIQUE (bot_id, tg_id))`)
    await rows(sql`CREATE INDEX IF NOT EXISTS tg_bot_users_tg ON tg_bot_users (tg_id)`)
  })().catch((error) => {
    ready = null
    throw error
  })
  return ready
}

/** Writing to the bot again also means it is no longer blocked. */
export async function noteBotUser(botId: number, from: { id: number; username?: string; is_bot?: boolean }) {
  if (from.is_bot) return
  await ensureBotUsers()
  await rows(sql`INSERT INTO tg_bot_users (bot_id, tg_id, username) VALUES (${botId}, ${from.id}, ${from.username ?? null})
    ON CONFLICT (bot_id, tg_id) DO UPDATE SET last_seen = now(), blocked = false, username = COALESCE(EXCLUDED.username, tg_bot_users.username)`)
}

/** Members who linked their account pressed Start on the chat bot before this list existed. */
export async function seedFromLinks(chatBotId: number | null) {
  await ensureBotUsers()
  if (!chatBotId) return
  await rows(sql`INSERT INTO tg_bot_users (bot_id, tg_id, username)
    SELECT ${chatBotId}, l.tg_id, l.tg_username FROM tg_links l WHERE NOT l.dm_blocked
    ON CONFLICT (bot_id, tg_id) DO NOTHING`)
}

/**
 * A row reaches its person only if it is the first open row for them: someone who wrote to three bots gets
 * the announcement once, from the earliest. Turned-off announcements (button or linked account) are respected.
 */
export const OPEN_BOT_USER = sql`NOT u.blocked AND NOT u.off
  AND NOT EXISTS (SELECT 1 FROM tg_links l WHERE l.tg_id = u.tg_id AND l.dm_off)
  AND NOT EXISTS (SELECT 1 FROM tg_bot_users u2 WHERE u2.tg_id = u.tg_id AND u2.id < u.id AND NOT u2.blocked AND NOT u2.off)`

export async function countBotUsers() {
  await ensureBotUsers()
  const [r] = await rows<{ n: string }>(sql`SELECT count(*) AS n FROM tg_bot_users u WHERE ${OPEN_BOT_USER}`)
  return Number(r?.n ?? 0)
}

export async function botUserSlice(after: number, limit: number) {
  await ensureBotUsers()
  return rows<{ id: string; bot_id: number; tg_id: string }>(sql`SELECT u.id, u.bot_id, u.tg_id FROM tg_bot_users u
    WHERE u.id > ${after} AND ${OPEN_BOT_USER} ORDER BY u.id LIMIT ${limit}`)
}

export async function markBotUser(botId: number, tgId: number, field: 'blocked' | 'off') {
  await ensureBotUsers()
  if (field === 'blocked') await rows(sql`UPDATE tg_bot_users SET blocked = true WHERE bot_id = ${botId} AND tg_id = ${tgId}`)
  else await rows(sql`UPDATE tg_bot_users SET off = true WHERE tg_id = ${tgId}`)
}

/** How many people each bot can reach, for the panel. */
export async function botUserCounts() {
  await ensureBotUsers()
  const r = await rows<{ bot_id: number; n: string }>(sql`SELECT u.bot_id, count(*) AS n FROM tg_bot_users u WHERE ${OPEN_BOT_USER} GROUP BY u.bot_id`)
  return r.map((x) => ({ botId: Number(x.bot_id), count: Number(x.n) }))
}
