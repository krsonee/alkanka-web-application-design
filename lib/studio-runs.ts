import 'server-only'
import { after, NextRequest, NextResponse } from 'next/server'
import { canPanel, getPanelSession } from '@/lib/admin-auth'
import { rows, sql } from '@/lib/db'
import { rejectCrossSite } from '@/lib/same-origin'
import { RUN_STALE_MINUTES, type RunArea, type StudioRun, type StudioRunDetail, type StudioRunStatus } from '@/lib/studio-runs-shared'

let ready: Promise<unknown> | null = null
function ensure() {
  ready ??= (async () => {
    await rows(sql`CREATE TABLE IF NOT EXISTS studio_runs (
      id serial PRIMARY KEY, staff text NOT NULL, area text NOT NULL, label text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'running', result text NOT NULL DEFAULT '', error text NOT NULL DEFAULT '',
      seen boolean NOT NULL DEFAULT false, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz)`)
    await rows(sql`CREATE INDEX IF NOT EXISTS studio_runs_staff_idx ON studio_runs (staff, started_at DESC)`)
  })().catch((error) => {
    ready = null
    throw error
  })
  return ready
}

type RawRun = {
  id: number
  area: RunArea
  label: string
  status: StudioRunStatus
  error: string
  result?: string
  started_at: string | Date
  finished_at: string | Date | null
}

const iso = (value: string | Date | null) => (value == null ? null : new Date(value).toISOString())

function toRun(row: RawRun): StudioRun {
  return {
    id: Number(row.id),
    area: row.area,
    label: row.label,
    status: row.status,
    error: row.error,
    startedAt: iso(row.started_at) ?? new Date().toISOString(),
    finishedAt: iso(row.finished_at),
  }
}

function parseResult(text: string | undefined) {
  if (!text) return null
  try {
    const value = JSON.parse(text)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** The staff member a run belongs to: a result can carry figures only that person may see. */
async function staffKey() {
  const session = await getPanelSession()
  if (!session || !(await canPanel('studio'))) return null
  return String(session.id)
}

/** A run cut off by the time limit never writes its end, so it is closed here once it is overdue. */
async function closeOverdue(staff: string) {
  await rows(sql`UPDATE studio_runs SET status = 'failed', finished_at = now(),
      error = 'Üretim süre sınırını aştı ve yarıda kaldı. Tekrar dene; harcama yazılmadıysa tutar düşülmez.'
    WHERE staff = ${staff} AND status = 'running' AND started_at < now() - make_interval(mins => ${RUN_STALE_MINUTES})`)
}

type DetachOptions = {
  area: RunArea
  label: (body: Record<string, unknown>) => string
  /** Requests that answer at once (a preview, a lookup) skip the queue. */
  instant?: (body: Record<string, unknown>) => boolean
}

/**
 * Answers the request with a run number at once and does the work afterwards on the server, so
 * leaving the page or closing the tab does not stop it. The handler is the route's own code, run
 * on a copy of the request; its JSON answer is stored as the run's result.
 */
export async function detachRun(request: NextRequest, options: DetachOptions, work: (request: NextRequest) => Promise<Response>) {
  const crossSite = rejectCrossSite(request)
  if (crossSite) return crossSite
  const staff = await staffKey()
  if (!staff) return NextResponse.json({ error: 'Oturum süresi doldu, tekrar giriş yap.' }, { status: 401 })

  const text = await request.text()
  let body: Record<string, unknown> | null = null
  try {
    const parsed = JSON.parse(text)
    body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    body = null
  }
  if (!body) return NextResponse.json({ error: 'İstek okunamadı.' }, { status: 400 })

  const copy = () => new NextRequest(request.url, { method: 'POST', headers: request.headers, body: text })
  if (options.instant?.(body)) return work(copy())

  await ensure()
  await rows(sql`DELETE FROM studio_runs WHERE started_at < now() - interval '7 days'`)
  const [run] = await rows<{ id: number }>(
    sql`INSERT INTO studio_runs (staff, area, label) VALUES (${staff}, ${options.area}, ${options.label(body).slice(0, 200)}) RETURNING id`,
  )
  const id = Number(run.id)

  after(async () => {
    try {
      const res = await work(copy())
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null
      if (res.ok && data) {
        await rows(sql`UPDATE studio_runs SET status = 'done', result = ${JSON.stringify(data)}, finished_at = now() WHERE id = ${id}`)
      } else {
        const error = typeof data?.error === 'string' && data.error ? data.error : 'Üretim başarısız oldu.'
        await rows(sql`UPDATE studio_runs SET status = 'failed', error = ${error}, finished_at = now() WHERE id = ${id}`)
      }
    } catch (error) {
      console.error('[studio-run]', id, error)
      await rows(
        sql`UPDATE studio_runs SET status = 'failed', error = 'Üretim yarıda kaldı, tekrar dene.', finished_at = now() WHERE id = ${id} AND status = 'running'`,
      ).catch(() => {})
    }
  })

  return NextResponse.json({ runId: id }, { status: 202 })
}

/** Runs still going, and finished ones the staff member has not looked at yet. */
export async function listRuns(): Promise<StudioRun[] | null> {
  const staff = await staffKey()
  if (!staff) return null
  await ensure()
  await closeOverdue(staff)
  const list = await rows<RawRun>(sql`SELECT id, area, label, status, error, started_at, finished_at FROM studio_runs
    WHERE staff = ${staff} AND (status = 'running' OR (seen = false AND finished_at > now() - interval '1 day'))
    ORDER BY started_at DESC LIMIT 12`)
  return list.map(toRun)
}

export async function getRun(id: number): Promise<StudioRunDetail | null | 'denied'> {
  const staff = await staffKey()
  if (!staff) return 'denied'
  await ensure()
  await closeOverdue(staff)
  const [row] = await rows<RawRun>(sql`SELECT id, area, label, status, error, result, started_at, finished_at FROM studio_runs
    WHERE id = ${id} AND staff = ${staff}`)
  if (!row) return null
  return { ...toRun(row), result: row.status === 'done' ? parseResult(row.result) : null }
}

export async function markSeen(ids: number[]) {
  const staff = await staffKey()
  if (!staff) return false
  await ensure()
  const list = ids.filter((n) => Number.isInteger(n) && n > 0).slice(0, 50)
  if (!list.length) return true
  await rows(sql`UPDATE studio_runs SET seen = true WHERE staff = ${staff} AND status <> 'running'
    AND id IN (SELECT value::int FROM jsonb_array_elements_text(${JSON.stringify(list)}::jsonb))`)
  return true
}
