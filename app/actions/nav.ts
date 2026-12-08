'use server'

import { pool } from '@/lib/db'
import { getMember } from '@/lib/member'
import { completedTaskIds, listPublicTasks, taskClaimMap } from '@/lib/tasks'

export type NavSignals = { openTasks: number; openTournaments: number; tvLive: boolean }

let tvCache: { at: number; live: boolean } | null = null
const TV_CACHE_MS = 2 * 60 * 1000

async function isTvLive() {
  if (tvCache && Date.now() - tvCache.at < TV_CACHE_MS) return tvCache.live
  const { getChannels } = await import('@/lib/kankatv')
  const live = await getChannels()
    .then((channels) => channels.some((c) => c.live))
    .catch(() => tvCache?.live ?? false)
  tvCache = { at: Date.now(), live }
  return live
}

async function countOpenTasks(userId: string) {
  const [tasks, done, claims] = await Promise.all([listPublicTasks(), completedTaskIds(userId), taskClaimMap(userId)])
  const finished = new Set(done)
  return tasks.filter((t) => !finished.has(t.id) && !claims[t.id]).length
}

/** Tournaments still taking sign-ups that this member has not joined and that still have a free seat. */
async function countOpenTournaments(userId: string) {
  const found = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n
       FROM tournaments t
      WHERE t.status = 'kayit'
        AND NOT EXISTS (SELECT 1 FROM tournament_entries e WHERE e.tournament_id = t.id AND e.user_id = $1)
        AND (COALESCE(t.max_players, 0) <= 0
             OR (SELECT count(*) FROM tournament_entries e WHERE e.tournament_id = t.id) < t.max_players)`,
    [userId],
  )
  return Number(found.rows[0]?.n) || 0
}

export async function getNavSignals(): Promise<NavSignals> {
  const member = await getMember().catch(() => null)
  const [tvLive, openTasks, openTournaments] = await Promise.all([
    isTvLive(),
    member ? countOpenTasks(member.id).catch(() => 0) : Promise.resolve(0),
    member ? countOpenTournaments(member.id).catch(() => 0) : Promise.resolve(0),
  ])
  return { openTasks, openTournaments, tvLive }
}
