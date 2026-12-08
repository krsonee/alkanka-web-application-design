import 'server-only'
import { pool } from '@/lib/db'
import { listTournamentTablesDue, nudgeTournamentTable } from './pvp/tables'
import { cutTournament, openDueRound, startDueTournament } from './tournaments'
import { notifyStartingSoon, REMINDER_MINUTES } from './tournament-notify'

/** Tables looked at in one pass. The rest wait for the next one, a minute later at most while anyone is on the site. */
const TABLES_PER_TICK = 60

/**
 * Moves every tournament's clock: starts the ones whose time has come, forfeits matches whose players
 * did not sit down, plays the move clock at tables nobody is watching, opens the round of a league that
 * plays one a day or a week, and closes tournaments at their end time. There is no schedule behind this. It runs when somebody opens the tournament page, with the
 * site's visitor-driven background jobs and once a day, so it costs one small query while no tournament
 * is due or running.
 */
let remindersReady: Promise<unknown> | null = null
const ensureReminders = () =>
  (remindersReady ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS tournament_reminders (
        tournament_id integer NOT NULL,
        minutes integer NOT NULL,
        sent_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (tournament_id, minutes)
      )`,
    )
    .catch((error) => {
      remindersReady = null
      throw error
    }))

/**
 * Reminds entrants 15 and 5 minutes before the start. Each reminder is claimed by its row first, so two
 * servers ticking at once send it once. A tick that comes late sends only the nearest one still ahead:
 * a tournament first seen 4 minutes before its start gets the 5-minute reminder, never both.
 */
async function remindSoon() {
  const soon = await pool.query<{ id: number; starts_at: Date }>(
    `SELECT id, starts_at FROM tournaments WHERE status = 'kayit' AND starts_at > now() AND starts_at <= now() + make_interval(mins => $1)`,
    [REMINDER_MINUTES[0]],
  )
  if (!soon.rowCount) return
  await ensureReminders()
  const now = Date.now()
  for (const t of soon.rows) {
    const left = (new Date(t.starts_at).getTime() - now) / 60_000
    const slot = [...REMINDER_MINUTES].reverse().find((m) => left <= m)
    if (!slot) continue
    const claim = await pool.query(
      `INSERT INTO tournament_reminders (tournament_id, minutes) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING minutes`,
      [Number(t.id), slot],
    )
    if (!claim.rowCount) continue
    if (slot !== REMINDER_MINUTES[0]) {
      await pool.query(`INSERT INTO tournament_reminders (tournament_id, minutes) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [Number(t.id), REMINDER_MINUTES[0]])
    }
    await notifyStartingSoon(Number(t.id), slot)
  }
}

export async function tournamentTick() {
  await remindSoon().catch((error) => console.error('[tournaments] başlangıç hatırlatması', error))
  const due = await pool.query<{ id: number; status: string; format: string; ends_at: Date | null }>(
    `SELECT id, status, format, ends_at FROM tournaments WHERE status = 'basladi' OR (status = 'kayit' AND starts_at <= now()) ORDER BY starts_at ASC`,
  )
  if (!due.rowCount) return

  for (const t of due.rows.filter((r) => r.status === 'kayit')) {
    await startDueTournament(Number(t.id)).catch((error) => console.error('[tournaments] saatinde başlatma', error))
  }

  const running = due.rows.filter((r) => r.status === 'basladi')
  if (!running.length) return
  const now = Date.now()
  const ending = running.filter((r) => r.ends_at && new Date(r.ends_at).getTime() <= now)

  // A tournament at its end time is settled in full first: whoever failed to sit down before the end lost that match.
  for (const t of ending) {
    const late = await listTournamentTablesDue([Number(t.id)], { joinOnly: true, before: new Date(t.ends_at!) })
    for (const table of late) await nudgeTournamentTable(table).catch((error) => console.error('[tournaments] süre sonu masa', error))
  }

  const open = running.filter((r) => !ending.includes(r)).map((r) => Number(r.id))
  if (open.length) {
    const tables = await listTournamentTablesDue(open, { limit: TABLES_PER_TICK })
    for (const table of tables) await nudgeTournamentTable(table).catch((error) => console.error('[tournaments] masa saati', error))
  }

  // After the forfeits above, so a round that was only waiting for a player who never came is settled first.
  for (const t of running) {
    if (t.format !== 'lig' || ending.includes(t)) continue
    await openDueRound(Number(t.id)).catch((error) => console.error('[tournaments] tur saati', error))
  }

  for (const t of ending) await cutTournament(Number(t.id)).catch((error) => console.error('[tournaments] süre sonu', error))
}
