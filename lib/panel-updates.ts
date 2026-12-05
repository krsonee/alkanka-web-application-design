import 'server-only'
import { rows, sql } from '@/lib/db'
import { PANEL_UPDATES } from '@/lib/panel-updates-shared'

let ready: Promise<void> | null = null

function ensure() {
  ready ??= rows(sql`CREATE TABLE IF NOT EXISTS panel_update_reads (
      username text NOT NULL,
      update_id text NOT NULL,
      read_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (username, update_id)
    )`)
    .then(() => undefined)
    .catch((error) => {
      ready = null
      throw error
    })
  return ready
}

/** Announcement ids this staff account has opened. */
export async function readUpdateIds(username: string): Promise<string[]> {
  await ensure()
  const r = await rows<{ update_id: string }>(sql`SELECT update_id FROM panel_update_reads WHERE username = ${username.toLowerCase()}`)
  return r.map((x) => x.update_id)
}

export async function markUpdatesRead(username: string, ids: string[]) {
  const known = new Set(PANEL_UPDATES.map((u) => u.id))
  const list = [...new Set(ids)].filter((id) => known.has(id))
  if (list.length === 0) return
  await ensure()
  await rows(sql`INSERT INTO panel_update_reads (username, update_id)
    SELECT ${username.toLowerCase()}, id FROM jsonb_array_elements_text(${JSON.stringify(list)}::jsonb) AS id
    ON CONFLICT DO NOTHING`)
}
