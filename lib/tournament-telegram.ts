import 'server-only'
import { rows, sql } from '@/lib/db'
import { SITE_URL } from '@/lib/seo'
import { ARENA_META } from '@/lib/arena'
import { TR_TZ } from '@/lib/tr-time'
import { botToken, callBot } from '@/lib/telegram-mirror'
import { TG_HTML, bold, tgNotice, type TgNotice } from '@/lib/tg-format'
import { systemButton } from '@/lib/tg-system-buttons'
import { FORMAT_SHORT, matchHref, type Tournament } from '@/lib/tournaments-shared'
import type { AnnounceKind, AnnounceResult, AnnounceTargets } from '@/lib/tournament-telegram-shared'

/** Every tournament has its own page; this is the address every message points to. */
export const tournamentUrl = (id: number) => `${SITE_URL}/turnuvalar/${id}`
const absolute = (path: string) => (path.startsWith('/') ? `${SITE_URL}${path}` : path)

type Btn = { text: string; url: string; style?: string; icon_custom_emoji_id?: string }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const waitFor = (error: unknown) => {
  const m = /retry after (\d+)/i.exec(String((error as Error)?.message ?? ''))
  return m ? Math.min(Number(m[1]), 30) * 1000 : 0
}

/** Sends one message. A styled button Telegram refuses is sent again as a plain one; a flood answer waits once. */
async function send(token: string, chatId: string | number, text: string, buttons: Btn[][]) {
  const base = { chat_id: chatId, text, ...TG_HTML }
  const markup = (b: Btn[][]) => (b.length ? { reply_markup: { inline_keyboard: b } } : {})
  const plain = buttons.map((r) => r.map(({ text: t, url }) => ({ text: t, url })))
  const attempt = async (b: Btn[][]) => {
    try {
      return await callBot<{ message_id: number }>(token, 'sendMessage', { ...base, ...markup(b) })
    } catch (error) {
      const wait = waitFor(error)
      if (!wait) throw error
      await sleep(wait)
      return callBot<{ message_id: number }>(token, 'sendMessage', { ...base, ...markup(b) })
    }
  }
  try {
    return await attempt(buttons)
  } catch (error) {
    const styled = buttons.some((r) => r.some((b) => b.style || b.icon_custom_emoji_id))
    if (!styled) throw error
    return attempt(plain)
  }
}

const when = (iso: string) =>
  new Intl.DateTimeFormat('tr-TR', { timeZone: TR_TZ, day: 'numeric', month: 'long', weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

const kc = (n: number) => `${n.toLocaleString('tr-TR')} KC`

/** The words of a panel announcement. The note written in the panel closes the message. */
export function announceNotice(t: Tournament, kind: AnnounceKind, note = ''): TgNotice {
  const game = ARENA_META[t.game]?.title ?? t.game
  const prize = t.kind === 'sponsor' ? t.prizeNote || 'Sponsor ödüllü' : kc(t.prizePool)
  const left = Math.max(0, t.maxPlayers - t.entries.length)
  const foot = note.trim() || undefined
  if (kind === 'basladi') {
    return {
      kind: 'duyuru',
      title: `Turnuva başladı: ${t.title}`,
      sub: `${game} · ${FORMAT_SHORT[t.format]}`,
      lines: [[bold('Oyuncu: '), `${t.entries.length} kişi`], [bold('Ödül: '), prize], t.format === 'puan' ? 'Puan tablosu canlı güncelleniyor.' : 'Maçlar açıldı, eşleşmeleri ve skorları canlı izle.'],
      foot,
    }
  }
  const head = kind === 'hatirlat' ? `Kayıtlar kapanmak üzere: ${t.title}` : `Yeni turnuva: ${t.title}`
  return {
    kind: kind === 'hatirlat' ? 'hatirlatma' : 'davet',
    title: head,
    sub: `${game} · ${FORMAT_SHORT[t.format]}`,
    lines: [
      [bold('Başlangıç: '), when(t.startsAt)],
      [bold('Katılım: '), t.entryFee > 0 ? kc(t.entryFee) : 'Ücretsiz'],
      [bold('Ödül: '), prize],
      [bold('Kontenjan: '), left > 0 ? `${t.entries.length} / ${t.maxPlayers} (${left} yer kaldı)` : `${t.maxPlayers} / ${t.maxPlayers} doldu`],
    ],
    foot,
  }
}

/** Our main (announcement) channel as registered in the Telegram section. */
export async function mainChannel() {
  const r = await rows<{ key: string; value: string }>(sql`SELECT key, value FROM tg_settings WHERE key IN ('channel_duyuru', 'channel_duyuru_id')`)
  const username = r.find((s) => s.key === 'channel_duyuru')?.value?.replace(/^@/, '').trim()
  const id = r.find((s) => s.key === 'channel_duyuru_id')?.value?.trim()
  if (!username && !id) return null
  return { chatId: id || `@${username}`, title: username ? `@${username}` : String(id) }
}

/** Every bot of ours, the chat bot first. The first one that may post in the channel sends. */
async function botOrder(): Promise<number[]> {
  const { getChatConfig } = await import('@/lib/telegram-chat')
  const chat = await getChatConfig().catch(() => null)
  const all = (await rows<{ id: number }>(sql`SELECT id FROM tg_bots ORDER BY id`)).map((b) => Number(b.id))
  return chat ? [chat.botId, ...all.filter((id) => id !== chat.botId)] : all
}

async function toMainChannel(text: string, buttons: Btn[][]): Promise<string> {
  const channel = await mainChannel()
  if (!channel) return 'Ana kanal kayıtlı değil (Telegram → Kanallar & kaynaklar → Duyuru kanalı).'
  let last = ''
  for (const id of await botOrder()) {
    try {
      await send(await botToken(id), channel.chatId, text, buttons)
      return ''
    } catch (error) {
      last = String((error as Error).message ?? error)
    }
  }
  return `${channel.title} kanalına hiçbir bot yazamadı. Botu kanalda yönetici yap ve "Mesaj gönder" iznini aç. (${last.slice(0, 120)})`
}

async function toChatGroup(notice: TgNotice, button: Btn): Promise<string> {
  const { announceToChat, getChatConfig } = await import('@/lib/telegram-chat')
  if (!(await getChatConfig().catch(() => null))) return 'Sohbet grubu bağlı değil (Telegram → Botlar → Sohbet botu).'
  await announceToChat({ ...notice, button: { text: button.text, url: button.url } })
  return ''
}

/** Telegram ids of linked members. Members who never started the bot are simply not found. */
async function linkedIds(userIds: string[]): Promise<Map<string, number>> {
  if (!userIds.length) return new Map()
  const r = await rows<{ user_id: string; tg_id: string }>(
    sql`SELECT user_id, tg_id FROM tg_links WHERE user_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(userIds)}::jsonb))`,
  )
  return new Map(r.map((x) => [String(x.user_id), Number(x.tg_id)]))
}

/** Every site member with a linked Telegram account, newest link first. */
async function everyLinkedMember(): Promise<string[]> {
  const r = await rows<{ user_id: string }>(sql`SELECT DISTINCT user_id FROM tg_links WHERE user_id IS NOT NULL AND user_id NOT LIKE 'misafir:%'`)
  return r.map((x) => String(x.user_id))
}

/** The table each entrant is sitting at right now, by member id. */
async function openTables(tournamentId: number): Promise<Map<string, string>> {
  const r = await rows<{ id: string; game: string; players: { id: string }[] | null }>(
    sql`SELECT id, game, players FROM game_tables WHERE tournament_id = ${tournamentId} AND status = 'oynaniyor'`,
  )
  const out = new Map<string, string>()
  for (const t of r) for (const p of t.players ?? []) if (p?.id) out.set(String(p.id), absolute(matchHref({ game: String(t.game), tableId: String(t.id) })))
  return out
}

export type DmNote = { userId: string; notice: TgNotice; tableUrl?: string | null }

/**
 * Personal DMs from the chat bot, about 20 a second so a full bracket stays under Telegram's limit.
 * Each one carries "Masana git" when the member has a table, and always the tournament page.
 */
export async function dmTournament(tournamentId: number, notes: DmNote[]): Promise<{ sent: number; unreachable: number }> {
  const { getChatConfig } = await import('@/lib/telegram-chat')
  const chat = await getChatConfig().catch(() => null)
  if (!chat || !notes.length) return { sent: 0, unreachable: notes.length }
  const token = await botToken(chat.botId)
  const ids = await linkedIds([...new Set(notes.map((n) => n.userId))])
  const view = await systemButton('tournament_view', { url: tournamentUrl(tournamentId) })
  let sent = 0
  for (const note of notes) {
    const tgId = ids.get(note.userId)
    if (!tgId) continue
    const buttons: Btn[][] = []
    if (note.tableUrl) buttons.push([(await systemButton('tournament_table', { url: note.tableUrl })) as Btn])
    buttons.push([view as Btn])
    try {
      await send(token, tgId, tgNotice(note.notice), buttons)
      sent++
    } catch {
      // Blocked the bot or never opened it: nothing to do.
    }
    await sleep(50)
  }
  return { sent, unreachable: notes.length - sent }
}

/** One panel announcement to the chosen places. Returns what happened in each. */
export async function announceTournament(t: Tournament, kind: AnnounceKind, targets: AnnounceTargets, note = ''): Promise<AnnounceResult> {
  const notice = announceNotice(t, kind, note)
  const key = kind === 'basladi' ? 'tournament_view' : 'tournament_join'
  const button = (await systemButton(key, { url: tournamentUrl(t.id) })) as Btn
  const result: AnnounceResult = {}
  if (targets.main) result.main = (await toMainChannel(tgNotice(notice), [[button]]).catch((e) => String((e as Error).message))) || 'ok'
  if (targets.chat) result.chat = (await toChatGroup(notice, button).catch((e) => String((e as Error).message))) || 'ok'
  if (targets.dm || targets.dmAll) {
    const tables = t.status === 'basladi' ? await openTables(t.id) : new Map<string, string>()
    const entrants = targets.dm ? t.entries.map((e) => e.userId).filter((id): id is string => !!id && !id.startsWith('misafir:')) : []
    // One message per person: an entrant who is also linked is not sent the announcement twice.
    const members = [...new Set([...entrants, ...(targets.dmAll ? await everyLinkedMember() : [])])]
    const out = await dmTournament(
      t.id,
      members.map((userId) => ({ userId, notice, tableUrl: tables.get(userId) ?? null })),
    )
    result.dm = { sent: out.sent, total: members.length }
  }
  await rows(sql`CREATE TABLE IF NOT EXISTS tournament_announces (
    id serial PRIMARY KEY, tournament_id int NOT NULL, kind text NOT NULL, targets text NOT NULL, result jsonb, sent_by text, created_at timestamptz NOT NULL DEFAULT now())`)
  return result
}

/**
 * The same announcement as a Post Merkezi draft: text, a link button to the tournament page, and the
 * main channel + chat group already chosen. The team adds images, videos and buttons there before sending.
 */
export async function announceDraft(t: Tournament, kind: AnnounceKind, note = '') {
  const { getChatConfig } = await import('@/lib/telegram-chat')
  const [channel, chat] = await Promise.all([mainChannel().catch(() => null), getChatConfig().catch(() => null)])
  const key = kind === 'basladi' ? 'tournament_view' : 'tournament_join'
  const look = (await systemButton(key, { url: tournamentUrl(t.id) })) as Btn
  const content = {
    text: tgNotice(announceNotice(t, kind, note)),
    media: [],
    buttons: [[{ id: `t${t.id}${Date.now().toString(36)}`, kind: 'link', label: look.text, value: tournamentUrl(t.id), track: true }]],
    options: { silent: false, protect: false, preview: false, pin: false, unpinHours: 0, deleteHours: 0, sponsorId: '' },
  }
  const chatIds = [channel?.chatId, chat?.chatId].filter((x): x is string => !!x).map(String)
  return { content, chatIds, botId: chat?.botId ?? null }
}

/** Stops a double tap from posting the same announcement twice in a row. */
export async function recentlyAnnounced(id: number, kind: AnnounceKind, targets: AnnounceTargets) {
  await rows(sql`CREATE TABLE IF NOT EXISTS tournament_announces (
    id serial PRIMARY KEY, tournament_id int NOT NULL, kind text NOT NULL, targets text NOT NULL, result jsonb, sent_by text, created_at timestamptz NOT NULL DEFAULT now())`)
  const key = targetKey(targets)
  const r = await rows<{ n: number }>(
    sql`SELECT count(*)::int AS n FROM tournament_announces WHERE tournament_id = ${id} AND kind = ${kind} AND targets = ${key} AND created_at > now() - interval '2 minutes'`,
  )
  return Number(r[0]?.n ?? 0) > 0
}

export async function logAnnounce(id: number, kind: AnnounceKind, targets: AnnounceTargets, result: AnnounceResult, by: string) {
  await rows(sql`INSERT INTO tournament_announces (tournament_id, kind, targets, result, sent_by)
    VALUES (${id}, ${kind}, ${targetKey(targets)}, ${JSON.stringify(result)}::jsonb, ${by})`)
}

export async function lastAnnounces(id: number) {
  await rows(sql`CREATE TABLE IF NOT EXISTS tournament_announces (
    id serial PRIMARY KEY, tournament_id int NOT NULL, kind text NOT NULL, targets text NOT NULL, result jsonb, sent_by text, created_at timestamptz NOT NULL DEFAULT now())`)
  const r = await rows<{ kind: string; targets: string; result: AnnounceResult | null; sent_by: string | null; created_at: string }>(
    sql`SELECT kind, targets, result, sent_by, created_at FROM tournament_announces WHERE tournament_id = ${id} ORDER BY id DESC LIMIT 8`,
  )
  return r.map((x) => ({ kind: x.kind as AnnounceKind, targets: x.targets, result: x.result ?? {}, by: x.sent_by ?? '', at: new Date(x.created_at).toISOString() }))
}

const targetKey = (t: AnnounceTargets) => [t.main && 'main', t.chat && 'chat', t.dm && 'dm', t.dmAll && 'dmAll'].filter(Boolean).join(',')
