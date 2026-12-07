import 'server-only'
import { randomBytes } from 'node:crypto'
import { rows, sql } from '@/lib/db'
import { getContent, setContent } from '@/lib/content'
import {
  MAX_OPEN_TRANSFERS,
  TRANSFER_DRAFT_HOURS,
  TRANSFER_STATUS_TR,
  cleanSiteUsername,
  cleanTransferSettings,
  type TransferCounts,
  type TransferFilter,
  type TransferRow,
  type TransferSettings,
  type TransferStatus,
} from '@/lib/aff-transfer-shared'

const SETTINGS_KEY = 'aff:transfer'

let ready: Promise<void> | null = null
export function ensureTransfers() {
  ready ??= (async () => {
    await rows(sql`CREATE TABLE IF NOT EXISTS aff_transfers (
      id serial PRIMARY KEY, code text UNIQUE, user_id text, member_name text,
      tg_id bigint, tg_name text, tg_username text,
      sponsor text NOT NULL, site_username text NOT NULL, status text NOT NULL DEFAULT 'draft',
      ticket_id int, gift_kc int NOT NULL DEFAULT 0, staff text, note text,
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`)
    await rows(sql`CREATE INDEX IF NOT EXISTS aff_transfers_status_idx ON aff_transfers (status, id DESC)`)
    await rows(sql`CREATE INDEX IF NOT EXISTS aff_transfers_ticket_idx ON aff_transfers (ticket_id)`)
    await rows(sql`CREATE UNIQUE INDEX IF NOT EXISTS aff_transfers_open_name ON aff_transfers (lower(sponsor), lower(site_username))
      WHERE status IN ('new','sent')`)
  })().catch((error) => {
    ready = null
    throw error
  })
  return ready
}

export async function getTransferSettings(): Promise<TransferSettings> {
  return cleanTransferSettings(await getContent(SETTINGS_KEY).catch(() => null))
}

export async function saveTransferSettings(input: unknown) {
  const clean = cleanTransferSettings(input)
  await setContent(SETTINGS_KEY, clean)
  return clean
}

/** Sponsor sites a member can pick: active sites on the site plus every sponsor support group. */
export async function transferSponsors(): Promise<string[]> {
  const names = new Map<string, string>()
  const add = (n: unknown) => {
    const name = String(n ?? '').trim()
    if (name && !names.has(name.toLocaleLowerCase('tr'))) names.set(name.toLocaleLowerCase('tr'), name)
  }
  const { listSites } = await import('@/lib/sites')
  for (const s of await listSites().catch(() => [])) if (s.active) add(s.name)
  const { getHub } = await import('@/lib/tg-hub')
  const hub = await getHub().catch(() => null)
  for (const s of hub?.support.sponsors ?? []) add(s.name)
  return [...names.values()].slice(0, 40)
}

async function knownSponsor(raw: unknown) {
  const wanted = String(raw ?? '').trim().toLocaleLowerCase('tr')
  return (await transferSponsors()).find((n) => n.toLocaleLowerCase('tr') === wanted) ?? null
}

const COLUMNS = sql`id, sponsor, site_username, member_name, user_id, tg_name, tg_username, status, ticket_id, gift_kc, staff, note, created_at, updated_at`

const toRow = (r: Record<string, unknown>): TransferRow => ({
  id: Number(r.id),
  sponsor: String(r.sponsor),
  siteUsername: String(r.site_username),
  memberName: (r.member_name as string | null) ?? null,
  userId: (r.user_id as string | null) ?? null,
  tgName: (r.tg_name as string | null) ?? null,
  tgUsername: (r.tg_username as string | null) ?? null,
  status: String(r.status) as TransferStatus,
  ticketId: r.ticket_id == null ? null : Number(r.ticket_id),
  giftKc: Number(r.gift_kc ?? 0),
  staff: (r.staff as string | null) ?? null,
  note: (r.note as string | null) ?? null,
  createdAt: new Date(String(r.created_at)).toISOString(),
  updatedAt: new Date(String(r.updated_at)).toISOString(),
})

export class TransferError extends Error {}

// Drizzle wraps the pg error, so the Postgres code sits on `cause`.
const isDuplicate = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } } | null
  return (err?.code ?? err?.cause?.code) === '23505'
}
const DUPLICATE = 'Bu kullanıcı adı için açık bir taşıma talebi zaten var. Ekibimiz sonuçlandırınca haber verecek.'

async function openCount(where: ReturnType<typeof sql>) {
  const [r] = await rows<{ n: string }>(sql`SELECT count(*) AS n FROM aff_transfers WHERE ${where}
    AND (status IN ('new','sent') OR (status = 'draft' AND created_at > now() - make_interval(hours => ${TRANSFER_DRAFT_HOURS})))`)
  return Number(r?.n ?? 0)
}

/** Site form: stores the request as a draft; the member confirms it in the support bot with the returned code. */
export async function createTransferDraft(member: { id: string; name: string }, sponsorRaw: unknown, usernameRaw: unknown) {
  await ensureTransfers()
  const settings = await getTransferSettings()
  if (!settings.enabled) throw new TransferError('Affiliate taşıma şu an kapalı.')
  const sponsor = await knownSponsor(sponsorRaw)
  if (!sponsor) throw new TransferError('Listeden bir sponsor site seç.')
  const username = cleanSiteUsername(usernameRaw)
  if (!username) throw new TransferError('Sponsor sitedeki kullanıcı adını 2-40 karakter olarak yaz (harf, rakam, . _ - @).')
  if ((await openCount(sql`user_id = ${member.id}`)) >= MAX_OPEN_TRANSFERS) {
    throw new TransferError(`En fazla ${MAX_OPEN_TRANSFERS} açık taşıma talebin olabilir. Sonuçlanmasını bekle.`)
  }
  const [dup] = await rows(sql`SELECT 1 FROM aff_transfers WHERE lower(sponsor) = lower(${sponsor}) AND lower(site_username) = lower(${username})
    AND status IN ('new','sent') LIMIT 1`)
  if (dup) throw new TransferError(DUPLICATE)
  const code = randomBytes(12).toString('base64url')
  await rows(sql`INSERT INTO aff_transfers (code, user_id, member_name, sponsor, site_username, status)
    VALUES (${code}, ${member.id}, ${member.name}, ${sponsor}, ${username}, 'draft')`)
  return { code, sponsor, username }
}

type TgPerson = { id: number; first_name?: string; last_name?: string; username?: string }
const tgName = (u: TgPerson) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Üye'

/** Bot side of the site form: the Telegram account that opens the link becomes the sender. */
export async function claimTransferDraft(code: string, user: TgPerson): Promise<TransferRow | 'missing' | 'duplicate'> {
  await ensureTransfers()
  try {
    const [r] = await rows(sql`UPDATE aff_transfers SET status = 'new', code = NULL, tg_id = ${user.id}, tg_name = ${tgName(user)},
        tg_username = ${user.username ?? null}, updated_at = now()
      WHERE code = ${code} AND status = 'draft' AND created_at > now() - make_interval(hours => ${TRANSFER_DRAFT_HOURS})
      RETURNING ${COLUMNS}`)
    return r ? toRow(r) : 'missing'
  } catch (e) {
    if (isDuplicate(e)) return 'duplicate'
    throw e
  }
}

/** Request typed straight into the support bot. A Telegram account linked to a membership brings the member along. */
export async function fileTransferFromBot(user: TgPerson, sponsor: string, username: string): Promise<TransferRow | 'limit' | 'duplicate'> {
  await ensureTransfers()
  if ((await openCount(sql`tg_id = ${user.id}`)) >= MAX_OPEN_TRANSFERS) return 'limit'
  const [link] = await rows<{ user_id: string; name: string | null }>(
    sql`SELECT l.user_id, u.name FROM tg_links l JOIN public."user" u ON u.id = l.user_id WHERE l.tg_id = ${user.id}`,
  ).catch(() => [])
  try {
    const [r] = await rows(sql`INSERT INTO aff_transfers (user_id, member_name, tg_id, tg_name, tg_username, sponsor, site_username, status)
      VALUES (${link?.user_id ?? null}, ${link?.name ?? null}, ${user.id}, ${tgName(user)}, ${user.username ?? null}, ${sponsor}, ${username}, 'new')
      RETURNING ${COLUMNS}`)
    return toRow(r)
  } catch (e) {
    if (isDuplicate(e)) return 'duplicate'
    throw e
  }
}

export async function attachTransferTicket(id: number, ticketId: number) {
  await rows(sql`UPDATE aff_transfers SET ticket_id = ${ticketId} WHERE id = ${id}`)
}

export async function dropTransfer(id: number) {
  await rows(sql`DELETE FROM aff_transfers WHERE id = ${id} AND status = 'new' AND ticket_id IS NULL`)
}

/**
 * Moves a request forward. "moved" pays the sponsor's gift (if the member is known) in the same
 * transaction that marks it, so a double click or a bot button pressed twice cannot pay twice.
 */
export async function setTransferStatus(
  id: number,
  status: 'sent' | 'moved' | 'rejected',
  staff: string,
  note = '',
  opts: { fromTicket?: boolean } = {},
): Promise<{ ok: boolean; message: string; gift?: number }> {
  await ensureTransfers()
  const [row] = await rows(sql`SELECT ${COLUMNS} FROM aff_transfers WHERE id = ${id}`)
  if (!row) return { ok: false, message: 'Talep bulunamadı.' }
  const t = toRow(row)
  const from = status === 'sent' ? ['new'] : ['new', 'sent']
  if (!from.includes(t.status)) return { ok: false, message: `Bu talep zaten "${TRANSFER_STATUS_TR[t.status]}" durumunda.` }
  const cleanNote = note.trim().slice(0, 500) || null

  let gift = 0
  if (status === 'moved') {
    const settings = await getTransferSettings()
    gift = t.userId ? settings.gifts[t.sponsor] ?? 0 : 0
    const { creditClaimed } = await import('@/lib/member')
    const done = await creditClaimed(t.userId ?? '', gift, `Affiliate taşıma hediyesi (${t.sponsor})`, async (c) => {
      const r = await c.query(
        `UPDATE aff_transfers SET status = 'moved', gift_kc = $2, staff = $3, note = COALESCE($4, note), updated_at = now()
         WHERE id = $1 AND status IN ('new','sent') RETURNING id`,
        [id, gift, staff, cleanNote],
      )
      return (r.rowCount ?? 0) > 0
    })
    if (!done) return { ok: false, message: 'Bu talep az önce başka biri tarafından sonuçlandırıldı.' }
  } else {
    const r = await rows(sql`UPDATE aff_transfers SET status = ${status}, staff = ${staff}, note = COALESCE(${cleanNote}, note), updated_at = now()
      WHERE id = ${id} AND status = ANY(${`{${from.join(',')}}`}::text[]) RETURNING id`)
    if (!r[0]) return { ok: false, message: 'Bu talep az önce başka biri tarafından güncellendi.' }
  }

  if (!opts.fromTicket && t.ticketId && status !== 'sent') {
    const { panelCloseTicket } = await import('@/lib/tg-support')
    const answer =
      status === 'moved'
        ? `${t.sponsor} hesabın (${t.siteUsername}) Alkanka güvencesine taşındı.${gift ? ` Hediye olarak ${gift.toLocaleString('tr-TR')} KC hesabına yüklendi.` : ''}`
        : `${t.sponsor} hesabın (${t.siteUsername}) taşınamadı.${cleanNote ? `\n\nNeden: ${cleanNote}` : ''}`
    await panelCloseTicket(t.ticketId, status === 'moved' ? 'resolved' : 'rejected', answer).catch((e) => console.error('[aff-transfer] ticket close failed', e))
  }
  return { ok: true, message: status === 'moved' ? (gift ? `Taşındı, ${gift} KC hediye verildi.` : 'Taşındı olarak işaretlendi.') : status === 'sent' ? 'Sponsora iletildi olarak işaretlendi.' : 'Reddedildi.', gift }
}

/** Called when staff close the linked ticket from Telegram. */
export async function settleFromTicket(ticketId: number, status: 'claimed' | 'resolved' | 'rejected', staff: string, answer = '') {
  await ensureTransfers()
  const [r] = await rows<{ id: number }>(sql`SELECT id FROM aff_transfers WHERE ticket_id = ${ticketId} AND status IN ('new','sent')`)
  if (!r) return
  const next = status === 'claimed' ? 'sent' : status === 'resolved' ? 'moved' : 'rejected'
  await setTransferStatus(Number(r.id), next, staff, status === 'rejected' ? answer : '', { fromTicket: true })
}

export async function listTransfers(filter: TransferFilter, q = '', limit = 100): Promise<TransferRow[]> {
  await ensureTransfers()
  const statusWhere =
    filter === 'open' ? sql`status IN ('new','sent')` : filter === 'moved' ? sql`status = 'moved'` : filter === 'rejected' ? sql`status = 'rejected'` : sql`status <> 'draft'`
  const term = q.trim().slice(0, 60)
  const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`
  const found = term
    ? await rows(sql`SELECT ${COLUMNS} FROM aff_transfers WHERE ${statusWhere} AND (site_username ILIKE ${like} OR sponsor ILIKE ${like}
        OR member_name ILIKE ${like} OR tg_username ILIKE ${like} OR tg_name ILIKE ${like}) ORDER BY id DESC LIMIT ${limit}`)
    : await rows(sql`SELECT ${COLUMNS} FROM aff_transfers WHERE ${statusWhere} ORDER BY id DESC LIMIT ${limit}`)
  return found.map(toRow)
}

export async function transferCounts(): Promise<TransferCounts> {
  await ensureTransfers()
  const [r] = await rows<{ open: string; moved: string; rejected: string }>(sql`SELECT
    count(*) FILTER (WHERE status IN ('new','sent')) AS open,
    count(*) FILTER (WHERE status = 'moved') AS moved,
    count(*) FILTER (WHERE status = 'rejected') AS rejected FROM aff_transfers`)
  return { open: Number(r?.open ?? 0), moved: Number(r?.moved ?? 0), rejected: Number(r?.rejected ?? 0) }
}

let botName: { at: number; name: string | null } | null = null
/** The support bot's @name, for the "send through the bot" link. Cached for 10 minutes. */
export async function supportBotUsername(): Promise<string | null> {
  if (botName && Date.now() - botName.at < 600_000) return botName.name
  const { getHub } = await import('@/lib/tg-hub')
  const hub = await getHub().catch(() => null)
  let name: string | null = null
  if (hub?.supportBotId && hub.support.enabled) {
    const { botToken, callBot } = await import('@/lib/telegram-mirror')
    const me = await callBot<{ username?: string }>(await botToken(hub.supportBotId), 'getMe').catch(() => null)
    name = me?.username ?? null
  }
  botName = { at: Date.now(), name }
  return name
}
