import 'server-only'
import { rows, sql } from '@/lib/db'
import { PANEL_UPDATES } from '@/lib/panel-updates-shared'
import type { CheckStatus, StaffAccount, TeamChecks, UpdateCheck } from '@/lib/panel-update-checks-shared'

let ready: Promise<void> | null = null

function ensure() {
  ready ??= rows(sql`CREATE TABLE IF NOT EXISTS panel_update_checks (
      username text NOT NULL,
      update_id text NOT NULL,
      status text NOT NULL,
      note text NOT NULL DEFAULT '',
      images jsonb NOT NULL DEFAULT '[]'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (username, update_id)
    )`)
    .then(() => undefined)
    .catch((error) => {
      ready = null
      throw error
    })
  return ready
}

type Row = { username: string; display_name: string | null; update_id: string; status: string; note: string; images: unknown; updated_at: string }

const toCheck = (r: Row): UpdateCheck => ({
  updateId: r.update_id,
  username: r.username,
  displayName: r.display_name || r.username,
  status: r.status === 'issue' ? 'issue' : 'ok',
  note: r.note,
  images: Array.isArray(r.images) ? r.images.filter((x): x is string => typeof x === 'string') : [],
  at: new Date(r.updated_at).toISOString(),
})

export const isKnownUpdate = (id: string) => PANEL_UPDATES.some((u) => u.id === id)

/** The signed-in staff member's own answers. */
export async function myChecks(username: string): Promise<UpdateCheck[]> {
  await ensure()
  const r = await rows<Row>(sql`SELECT c.*, a.display_name FROM panel_update_checks c
    LEFT JOIN panel_accounts a ON lower(a.username) = c.username
    WHERE c.username = ${username.toLowerCase()}`)
  return r.map(toCheck)
}

/** Owner only: every active staff account (the owner does not answer) and all answers. */
export async function teamChecks(): Promise<TeamChecks> {
  await ensure()
  const [staff, checks] = await Promise.all([
    rows<{ username: string; display_name: string | null }>(sql`SELECT username, display_name FROM panel_accounts
      WHERE active AND NOT is_owner ORDER BY lower(username)`),
    rows<Row>(sql`SELECT c.*, a.display_name FROM panel_update_checks c
      JOIN panel_accounts a ON lower(a.username) = c.username AND a.active AND NOT a.is_owner
      ORDER BY c.updated_at DESC`),
  ])
  return {
    staff: staff.map((s): StaffAccount => ({ username: s.username.toLowerCase(), displayName: s.display_name || s.username })),
    checks: checks.map(toCheck),
  }
}

export async function previousImages(username: string, updateId: string): Promise<string[]> {
  await ensure()
  const [r] = await rows<{ images: unknown }>(sql`SELECT images FROM panel_update_checks WHERE username = ${username.toLowerCase()} AND update_id = ${updateId}`)
  return Array.isArray(r?.images) ? r.images.filter((x): x is string => typeof x === 'string') : []
}

export async function saveCheck(input: { username: string; updateId: string; status: CheckStatus; note: string; images: string[] }) {
  await ensure()
  const user = input.username.toLowerCase()
  await rows(sql`INSERT INTO panel_update_checks (username, update_id, status, note, images)
    VALUES (${user}, ${input.updateId}, ${input.status}, ${input.note}, ${JSON.stringify(input.images)}::jsonb)
    ON CONFLICT (username, update_id) DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note,
      images = EXCLUDED.images, updated_at = now()`)
}

/** Image paths are only ever shown to the owner, so the reader checks it belongs to some answer. */
export async function isCheckImage(path: string) {
  await ensure()
  const r = await rows(sql`SELECT 1 FROM panel_update_checks WHERE images ? ${path} LIMIT 1`)
  return r.length > 0
}
