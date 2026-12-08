import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { rows, sql } from '@/lib/db'
import { getContent, setContent } from '@/lib/content'
import { SITE_URL } from '@/lib/seo'
import { sendMail } from '@/lib/mail'
import {
  BLAST_DAILY_DEFAULT,
  BLAST_DAILY_MAX,
  BLAST_LIMIT_KEY,
  BLAST_MAX_WAITING,
  BLAST_PRESETS,
  BLAST_TEMPLATES_MAX,
  blastLayout,
  escapeBlast,
  fillBlast,
  type BlastAudience,
  type BlastItem,
  type BlastOverview,
  type BlastStatus,
  type BlastTemplate,
} from '@/lib/mail-blast-shared'

let ready: Promise<unknown> | undefined

function ensure() {
  ready ??= (async () => {
    await rows(sql`CREATE TABLE IF NOT EXISTS mail_blasts (
      id serial PRIMARY KEY,
      subject text NOT NULL,
      html text NOT NULL,
      audience text NOT NULL,
      audience_ref integer,
      audience_label text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'waiting',
      send_at timestamptz NOT NULL,
      created_by text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      done_at timestamptz
    )`)
    await rows(sql`CREATE TABLE IF NOT EXISTS mail_blast_recipients (
      blast_id integer NOT NULL,
      user_id text NOT NULL,
      email text NOT NULL,
      name text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'pending',
      claimed_at timestamptz,
      sent_at timestamptz,
      PRIMARY KEY (blast_id, user_id)
    )`)
    await rows(sql`CREATE INDEX IF NOT EXISTS mail_blast_recipients_pending ON mail_blast_recipients (status, blast_id)`)
    await rows(sql`CREATE INDEX IF NOT EXISTS mail_blast_recipients_sent_at ON mail_blast_recipients (sent_at) WHERE status = 'sent'`)
    await rows(sql`CREATE TABLE IF NOT EXISTS mail_optouts (
      user_id text PRIMARY KEY,
      created_at timestamptz NOT NULL DEFAULT now()
    )`)
    await rows(sql`CREATE TABLE IF NOT EXISTS mail_blast_templates (
      id serial PRIMARY KEY,
      title text NOT NULL,
      subject text NOT NULL,
      html text NOT NULL,
      created_by text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )`)
  })().catch((e) => {
    ready = undefined
    throw e
  })
  return ready
}

/* ---------- leaving the list ---------- */

function leaveSecret() {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error('BETTER_AUTH_SECRET yok')
  return secret
}

const leaveSign = (userId: string) => createHmac('sha256', leaveSecret()).update(`mail-leave:${userId}`).digest('base64url').slice(0, 32)

export const leaveUrl = (userId: string) => `${SITE_URL}/mail-iptal?u=${encodeURIComponent(userId)}&t=${leaveSign(userId)}`

export function leaveTokenOk(userId: string, token: string) {
  if (!userId || !token) return false
  const want = Buffer.from(leaveSign(userId))
  const got = Buffer.from(token)
  return want.length === got.length && timingSafeEqual(want, got)
}

export async function optOut(userId: string) {
  await ensure()
  await rows(sql`INSERT INTO mail_optouts (user_id) VALUES (${userId}) ON CONFLICT DO NOTHING`)
  await rows(sql`UPDATE mail_blast_recipients SET status = 'skipped' WHERE user_id = ${userId} AND status = 'pending'`)
}

export async function optIn(userId: string) {
  await ensure()
  await rows(sql`DELETE FROM mail_optouts WHERE user_id = ${userId}`)
}

/* ---------- audience ---------- */

/** Members who confirmed their e-mail, minus the ones who left the list and placeholder test addresses. */
const reachableWhere = sql`u."emailVerified" = true AND u.email IS NOT NULL AND u.email <> ''
  AND u.email NOT ILIKE '%@example.com' AND u.email NOT ILIKE '%.invalid'
  AND NOT EXISTS (SELECT 1 FROM mail_optouts o WHERE o.user_id = u.id)`

function audienceWhere(audience: BlastAudience, ref: number | null) {
  if (audience === 'tournament') {
    return sql`${reachableWhere} AND EXISTS (SELECT 1 FROM tournament_entries e WHERE e.tournament_id = ${ref ?? 0} AND e.user_id = u.id)`
  }
  return reachableWhere
}

export async function audienceSize(audience: BlastAudience, ref: number | null) {
  await ensure()
  const [row] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM "user" u WHERE ${audienceWhere(audience, ref)}`)
  return row?.n ?? 0
}

/* ---------- daily limit ---------- */

export async function getDailyLimit() {
  const stored = await getContent<{ limit?: number }>(BLAST_LIMIT_KEY).catch(() => null)
  const n = Math.floor(Number(stored?.limit))
  return Number.isFinite(n) && n > 0 ? Math.min(n, BLAST_DAILY_MAX) : BLAST_DAILY_DEFAULT
}

export async function setDailyLimit(limit: number) {
  const n = Math.floor(limit)
  if (!Number.isFinite(n) || n < 1 || n > BLAST_DAILY_MAX) throw new Error(`Günlük sınır 1 ile ${BLAST_DAILY_MAX.toLocaleString('tr-TR')} arasında olmalı.`)
  await setContent(BLAST_LIMIT_KEY, { limit: n })
}

async function sentToday() {
  const [row] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM mail_blast_recipients
    WHERE status = 'sent' AND sent_at >= (date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul')`)
  return row?.n ?? 0
}

export async function blastOverview(): Promise<BlastOverview> {
  await ensure()
  const [[counts], today, dailyLimit] = await Promise.all([
    rows<{ reachable: number; opted: number }>(sql`SELECT
      (SELECT count(*)::int FROM "user" u WHERE ${reachableWhere}) AS reachable,
      (SELECT count(*)::int FROM mail_optouts) AS opted`),
    sentToday(),
    getDailyLimit(),
  ])
  return { reachable: counts?.reachable ?? 0, optedOut: counts?.opted ?? 0, sentToday: today, dailyLimit }
}

/* ---------- blasts ---------- */

type BlastRow = {
  id: number
  subject: string
  audience: BlastAudience
  audience_label: string
  status: BlastStatus
  send_at: string
  created_by: string
  created_at: string
  done_at: string | null
  total: number
  sent: number
  failed: number
}

export async function listBlasts(): Promise<BlastItem[]> {
  await ensure()
  const list = await rows<BlastRow>(sql`SELECT b.id, b.subject, b.audience, b.audience_label, b.status, b.send_at, b.created_by, b.created_at, b.done_at,
      count(r.user_id)::int AS total,
      count(r.user_id) FILTER (WHERE r.status = 'sent')::int AS sent,
      count(r.user_id) FILTER (WHERE r.status = 'failed')::int AS failed
    FROM mail_blasts b LEFT JOIN mail_blast_recipients r ON r.blast_id = b.id
    GROUP BY b.id ORDER BY b.id DESC LIMIT 40`)
  return list.map((r) => ({
    id: r.id,
    subject: r.subject,
    audience: r.audience,
    audienceLabel: r.audience_label,
    status: r.status,
    sendAt: new Date(r.send_at).toISOString(),
    total: r.total,
    sent: r.sent,
    failed: r.failed,
    createdBy: r.created_by,
    createdAt: new Date(r.created_at).toISOString(),
    doneAt: r.done_at ? new Date(r.done_at).toISOString() : null,
  }))
}

export async function createBlast(input: {
  subject: string
  html: string
  audience: BlastAudience
  ref: number | null
  label: string
  sendAt: string
  by: string
}): Promise<number | null> {
  await ensure()
  const [waiting] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM mail_blasts WHERE status IN ('waiting', 'sending')`)
  if ((waiting?.n ?? 0) >= BLAST_MAX_WAITING) return null
  const [row] = await rows<{ id: number }>(sql`INSERT INTO mail_blasts (subject, html, audience, audience_ref, audience_label, send_at, created_by)
    VALUES (${input.subject}, ${input.html}, ${input.audience}, ${input.ref}, ${input.label}, ${input.sendAt}, ${input.by}) RETURNING id`)
  return row?.id ?? null
}

/** Stops a waiting or running send; mails already sent stay sent. */
export async function cancelBlast(id: number) {
  await ensure()
  const done = await rows<{ id: number }>(sql`UPDATE mail_blasts SET status = 'cancelled', done_at = now()
    WHERE id = ${id} AND status IN ('waiting', 'sending') RETURNING id`)
  if (done.length) await rows(sql`UPDATE mail_blast_recipients SET status = 'skipped' WHERE blast_id = ${id} AND status = 'pending'`)
  return done.length > 0
}

/** Freezes the recipient list the moment a send starts, so members who join later are not added. */
async function startDue() {
  const started = await rows<{ id: number; audience: BlastAudience; audience_ref: number | null }>(sql`UPDATE mail_blasts
    SET status = 'sending', started_at = now() WHERE status = 'waiting' AND send_at <= now()
    RETURNING id, audience, audience_ref`)
  for (const b of started) {
    await rows(sql`INSERT INTO mail_blast_recipients (blast_id, user_id, email, name)
      SELECT ${b.id}, u.id, u.email, COALESCE(u.name, '') FROM "user" u WHERE ${audienceWhere(b.audience, b.audience_ref)}
      ON CONFLICT DO NOTHING`)
  }
}

const BATCH = 10
let running = false

/**
 * Sends waiting mails until the time budget or the daily limit runs out. Runs from the panel right
 * after a send is created and from the visitor-driven tick, so nothing polls the database on its own.
 * A claimed mail is never sent twice: a claim older than 15 minutes is marked failed, not retried.
 */
export async function runMailBlasts({ ms = 20_000 }: { ms?: number } = {}) {
  if (running) return
  running = true
  const until = Date.now() + ms
  try {
    await ensure()
    const [due] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM mail_blasts
      WHERE status = 'sending' OR (status = 'waiting' AND send_at <= now())`)
    if (!due?.n) return
    await startDue()
    await rows(sql`UPDATE mail_blast_recipients SET status = 'failed' WHERE status = 'claimed' AND claimed_at < now() - interval '15 minutes'`)
    await rows(sql`UPDATE mail_blast_recipients r SET status = 'skipped' WHERE r.status = 'pending'
      AND EXISTS (SELECT 1 FROM mail_optouts o WHERE o.user_id = r.user_id)`)
    const limit = await getDailyLimit()
    const bodies = new Map<number, { subject: string; html: string }>()
    while (Date.now() < until) {
      const left = limit - (await sentToday())
      if (left <= 0) break
      const batch = await rows<{ blast_id: number; user_id: string; email: string; name: string }>(sql`UPDATE mail_blast_recipients r
        SET status = 'claimed', claimed_at = now()
        FROM (SELECT blast_id, user_id FROM mail_blast_recipients
          WHERE status = 'pending' AND blast_id IN (SELECT id FROM mail_blasts WHERE status = 'sending')
          ORDER BY blast_id LIMIT ${Math.min(BATCH, left)} FOR UPDATE SKIP LOCKED) p
        WHERE r.blast_id = p.blast_id AND r.user_id = p.user_id
        RETURNING r.blast_id, r.user_id, r.email, r.name`)
      if (!batch.length) break
      for (const m of batch) {
        let body = bodies.get(m.blast_id)
        if (!body) {
          const [b] = await rows<{ subject: string; html: string }>(sql`SELECT subject, html FROM mail_blasts WHERE id = ${m.blast_id}`)
          body = b ?? { subject: '', html: '' }
          bodies.set(m.blast_id, body)
        }
        const leave = leaveUrl(m.user_id)
        const html = fillBlast(body.html, { ad: m.name || 'Kanka', site: SITE_URL, iptal: leave }).replace(/%PRE%/g, body.subject)
        const ok = await sendMail(m.email, body.subject, html, undefined, {
          'List-Unsubscribe': `<${leave}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        })
          .then(() => true)
          .catch(() => false)
        await rows(sql`UPDATE mail_blast_recipients SET status = ${ok ? 'sent' : 'failed'}, sent_at = now()
          WHERE blast_id = ${m.blast_id} AND user_id = ${m.user_id}`)
      }
    }
    await rows(sql`UPDATE mail_blasts b SET status = 'sent', done_at = now() WHERE b.status = 'sending'
      AND NOT EXISTS (SELECT 1 FROM mail_blast_recipients r WHERE r.blast_id = b.id AND r.status IN ('pending', 'claimed'))`)
  } finally {
    running = false
  }
}

export async function sendBlastTest(to: string, subject: string, html: string, name: string) {
  const filled = fillBlast(html, { ad: name || 'Kanka', site: SITE_URL, iptal: `${SITE_URL}/mail-iptal` }).replace(/%PRE%/g, subject)
  await sendMail(to, `[Deneme] ${subject}`, filled)
}

/* ---------- templates ---------- */

export async function listBlastTemplates(): Promise<BlastTemplate[]> {
  await ensure()
  return rows<BlastTemplate>(sql`SELECT id, title, subject, html FROM mail_blast_templates ORDER BY id DESC`)
}

export async function saveBlastTemplate(input: { title: string; subject: string; html: string; by: string }): Promise<'saved' | 'updated' | 'full'> {
  await ensure()
  const updated = await rows<{ id: number }>(sql`UPDATE mail_blast_templates SET subject = ${input.subject}, html = ${input.html}
    WHERE title = ${input.title} RETURNING id`)
  if (updated.length) return 'updated'
  const [count] = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM mail_blast_templates`)
  if ((count?.n ?? 0) >= BLAST_TEMPLATES_MAX) return 'full'
  await rows(sql`INSERT INTO mail_blast_templates (title, subject, html, created_by) VALUES (${input.title}, ${input.subject}, ${input.html}, ${input.by})`)
  return 'saved'
}

export async function deleteBlastTemplate(id: number) {
  await ensure()
  await rows(sql`DELETE FROM mail_blast_templates WHERE id = ${id}`)
}

/* ---------- tournament mail ---------- */

const trWhen = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })

export type TournamentMailKind = 'acilis' | 'basladi' | 'sonuc'
export type TournamentMailDraft = { subject: string; html: string } | { error: string }

async function payoutRows(id: number): Promise<{ key: string; place: number; amount: number }[]> {
  try {
    const list = (await rows(
      sql`SELECT player_key, place, amount FROM tournament_payouts WHERE tournament_id = ${id} ORDER BY place, amount DESC`,
    )) as unknown as { player_key: string; place: number | string; amount: number | string }[]
    return list.map((r) => ({ key: String(r.player_key), place: Number(r.place), amount: Number(r.amount) }))
  } catch {
    return []
  }
}

async function resultMail(id: number): Promise<TournamentMailDraft | null> {
  const { getTournament } = await import('@/lib/tournaments')
  const t = await getTournament(id)
  if (!t) return null
  if (t.status !== 'bitti') return { error: 'Bu turnuva henüz bitmedi. Sonuç maili ancak bitmiş turnuvadan doldurulur.' }
  const nameOf = (key: string) => t.names[key] ?? key
  const payouts = (await payoutRows(t.id)).filter((p) => p.amount > 0).slice(0, 8)
  const lines: string[] = []
  if (t.winner) lines.push(`Şampiyon: <b>${escapeBlast(t.winner)}</b>`)
  if (payouts.length) {
    lines.push('', '<b>Ödül alanlar</b>')
    for (const p of payouts) lines.push(`${p.place + 1}. ${escapeBlast(nameOf(p.key))} · ${p.amount.toLocaleString('tr-TR')} KC`)
  } else if (t.kind === 'sponsor' && t.prizeNote) {
    lines.push('', `Ödül: ${escapeBlast(t.prizeNote)}`)
  }
  if (!lines.length) return { error: 'Bu turnuvanın şampiyonu ya da ödül kaydı yok. Sonuç mailini elle yaz.' }
  const preset = BLAST_PRESETS.find((p) => p.key === 'turnuva-sonuc')!
  return {
    subject: t.winner ? preset.subject.replace('[Turnuva adı]', t.title) : `${t.title} sona erdi, sonuçlar belli oldu`,
    html: blastLayout(
      `${escapeBlast(t.title)} tamamlandı`,
      `Selam {{ad}}, turnuva sona erdi.<br><br>${lines.join('<br>')}<br><br>Sıradaki turnuvada görüşmek üzere.`,
      { label: 'Sonuçları gör', url: `${SITE_URL}/turnuvalar/${t.id}` },
    ),
  }
}

async function startedMail(id: number): Promise<TournamentMailDraft | null> {
  const { getTournament } = await import('@/lib/tournaments')
  const { FORMAT_LABEL } = await import('@/lib/tournaments-shared')
  const t = await getTournament(id)
  if (!t) return null
  if (t.status !== 'basladi') return { error: 'Bu turnuva şu an oynanmıyor. Başladı maili ancak devam eden turnuvadan doldurulur.' }
  const game = t.game.charAt(0).toLocaleUpperCase('tr-TR') + t.game.slice(1)
  const lines = [
    `Oyun: ${escapeBlast(game)}`,
    `Tür: ${escapeBlast(FORMAT_LABEL[t.format] ?? t.format)}`,
    `Oyuncu: ${t.entries.length} kişi`,
  ]
  if (t.format !== 'puan' && t.joinMinutes > 0) lines.push(`Masaya giriş süresi: ${t.joinMinutes} dakika`)
  if (t.endsAt) lines.push(`Bitiş: ${escapeBlast(trWhen.format(new Date(t.endsAt)))}`)
  const note =
    t.format === 'puan'
      ? 'Bu bir puan ligi: bitiş saatine kadar oynadığın her oyun puan tablosuna sayılır.'
      : 'Eşleşmen ve masan turnuva sayfasında. Masaya zamanında gir.'
  const preset = BLAST_PRESETS.find((p) => p.key === 'turnuva-basladi')!
  return {
    subject: preset.subject.replace('[Turnuva adı]', t.title),
    html: blastLayout(
      'Selam {{ad}}, turnuva başladı',
      `<b>${escapeBlast(t.title)}</b> şu an oynanıyor.<br><br>${lines.join('<br>')}<br><br>${note}`,
      { label: 'Turnuvaya git', url: `${SITE_URL}/turnuvalar/${t.id}` },
    ),
  }
}

export async function tournamentMail(id: number, kind: TournamentMailKind = 'acilis'): Promise<TournamentMailDraft | null> {
  if (kind === 'sonuc') return resultMail(id)
  if (kind === 'basladi') return startedMail(id)
  const { getTournament } = await import('@/lib/tournaments')
  const t = await getTournament(id)
  if (!t) return null
  const game = t.game.charAt(0).toLocaleUpperCase('tr-TR') + t.game.slice(1)
  const prize = t.kind === 'sponsor' ? t.prizeNote || 'Sponsor ödülü' : `${t.prizePool.toLocaleString('tr-TR')} KC`
  const fee = t.entryFee > 0 ? `${t.entryFee.toLocaleString('tr-TR')} KC` : 'Ücretsiz'
  const lines = [
    `Oyun: ${escapeBlast(game)}`,
    `Başlangıç: ${escapeBlast(trWhen.format(new Date(t.startsAt)))}`,
    `Ödül havuzu: ${escapeBlast(prize)}`,
    `Katılım: ${escapeBlast(fee)}`,
    `Kontenjan: ${t.maxPlayers} kişi`,
  ]
  const preset = BLAST_PRESETS.find((p) => p.key === 'turnuva')!
  return {
    subject: preset.subject.replace('[Turnuva adı]', t.title),
    html: blastLayout(
      'Selam {{ad}}, yeni turnuva başlıyor',
      `<b>${escapeBlast(t.title)}</b> kayıtları açıldı.<br><br>${lines.join('<br>')}<br><br>Kontenjan dolmadan yerini al.`,
      { label: 'Turnuvaya katıl', url: `${SITE_URL}/turnuvalar/${t.id}` },
    ),
  }
}
