import 'server-only'
import { rows, sql } from '@/lib/db'
import { botToken, callBot, dropAutoFed, ensureTables, entitiesToCleanHtml, entitiesToPostText, normalizeChat, stripTags } from '@/lib/telegram-mirror'
import { FILTER_PRESETS } from '@/lib/telegram-filters'
import { decodeEntities } from '@/lib/html-entities'
import type { TgMessage, TgUpdate } from '@/lib/telegram-chat'
import { campaignPost } from '@/lib/promo-post'
import { TG_HTML, bold, noticeMarkup, tgLines, tgNotice, type TgLine, type TgNotice } from '@/lib/tg-format'
import { buttonError, buttonMarkup, cleanButtons, type PostButton } from '@/lib/tg-buttons'

export type ApprovalKind = 'market' | 'task' | 'complaint'

export type ShareRule = {
  id: string
  name: string
  enabled: boolean
  sourceChat: string
  sourceTitle: string
  trigger: string
  appendText: string
  replyText: string
  targetIds: number[]
  /** Link buttons put under every post shared for this sponsor. */
  buttons: PostButton[]
}

export const MAX_SHARE_RULES = 30

export type BotSuite = {
  siteOrigin: string
  share: {
    enabled: boolean
    botId: number | null
    rules: ShareRule[]
  }
  odds: { note: string; winText: string; targetIds: number[] }
  approvals: { enabled: boolean; botId: number | null; chatId: string; chatTitle: string; templates: Record<ApprovalKind, string> }
}

export type ShareStatus = { lastError: string | null; lastRunAt: string | null; shared: number }

export type OddsDeal = { id: number; brand: string; title: string; link: string; createdAt: string; result: 'won' | 'lost' | null }

export const APPROVAL_LABELS: Record<ApprovalKind, string> = {
  market: 'Market talebi',
  task: 'Görev onayı',
  complaint: 'Şikâyet',
}

export const DEFAULT_SUITE: BotSuite = {
  siteOrigin: '',
  share: {
    enabled: false,
    botId: null,
    rules: [],
  },
  odds: {
    note: '',
    winText: 'ÖZEL ORAN KAZANDI\n\n{marka}: {baslik}\n\n{link}',
    targetIds: [],
  },
  approvals: {
    enabled: false,
    botId: null,
    chatId: '',
    chatTitle: '',
    templates: {
      market: 'Yeni market talebi\nÜye: {uye}\nÜrün: {detay}\nTarih: {tarih}\nOnay için: {panel}',
      task: 'Görev onay bekliyor\nÜye: {uye}\nGörev: {detay}\nTarih: {tarih}\nOnay için: {panel}',
      complaint: 'Yeni şikâyet\nÜye: {uye}\nKonu: {detay}\nTarih: {tarih}\nİncelemek için: {panel}',
    },
  },
}

const SUITE_KEY = 'bot_suite'
const CAPTION_LIMIT = 1024
const MESSAGE_LIMIT = 4096
const NOTIFY_TIMEOUT_MS = 6000

let ready: Promise<void> | null = null
function ensureSuiteTables() {
  ready ??= (async () => {
    await ensureTables()
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_share_log (
      id serial PRIMARY KEY, chat_id text NOT NULL, message_id bigint NOT NULL, status text NOT NULL, detail text,
      created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (chat_id, message_id))`)
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_share_album (
      chat_id text NOT NULL, group_id text NOT NULL, message_id bigint NOT NULL, type text NOT NULL, file_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (chat_id, message_id))`)
    await rows(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS result text`)
    await rows(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS result_at timestamptz`)
  })().catch((error) => {
    ready = null
    throw error
  })
  return ready
}

const ids = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [])
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)
const num = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null)

export const DEFAULT_RULE = {
  trigger: '#paylaş',
  appendText: '',
  replyText: 'Paylaşıldı:',
}

function parseRule(r: Record<string, unknown>, fallbackId: string): ShareRule {
  const sourceTitle = str(r.sourceTitle, '')
  return {
    id: str(r.id, '') || fallbackId,
    name: str(r.name, '') || sourceTitle,
    enabled: r.enabled === undefined ? true : Boolean(r.enabled),
    sourceChat: str(r.sourceChat, ''),
    sourceTitle,
    trigger: str(r.trigger, DEFAULT_RULE.trigger),
    appendText: str(r.appendText, DEFAULT_RULE.appendText),
    replyText: str(r.replyText, DEFAULT_RULE.replyText),
    targetIds: ids(r.targetIds),
    buttons: cleanButtons(r.buttons),
  }
}

function parseSuite(raw: string | undefined): BotSuite {
  let data: Record<string, any> = {}
  try {
    data = raw ? JSON.parse(raw) : {}
  } catch {
    data = {}
  }
  const d = DEFAULT_SUITE
  const s = data.share ?? {}
  const o = data.odds ?? {}
  const a = data.approvals ?? {}
  const t = a.templates ?? {}
  return {
    siteOrigin: str(data.siteOrigin, ''),
    share: {
      enabled: Boolean(s.enabled),
      botId: num(s.botId),
      rules: Array.isArray(s.rules)
        ? s.rules.map((r: Record<string, unknown>, i: number) => parseRule(r, `r${i + 1}`)).filter((r: ShareRule) => r.sourceChat)
        : s.sourceChat
          ? [parseRule({ ...s, enabled: true }, 'r1')]
          : [],
    },
    odds: { note: str(o.note, ''), winText: str(o.winText, d.odds.winText), targetIds: ids(o.targetIds) },
    approvals: {
      enabled: Boolean(a.enabled),
      botId: num(a.botId),
      chatId: str(a.chatId, ''),
      chatTitle: str(a.chatTitle, ''),
      templates: {
        market: str(t.market, d.approvals.templates.market),
        task: str(t.task, d.approvals.templates.task),
        complaint: str(t.complaint, d.approvals.templates.complaint),
      },
    },
  }
}

async function getSetting(key: string) {
  const r = await rows<{ value: string }>(sql`SELECT value FROM tg_settings WHERE key = ${key}`)
  return r[0]?.value
}

async function setSetting(key: string, value: string) {
  await rows(sql`INSERT INTO tg_settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`)
}

export async function getBotSuite(): Promise<BotSuite> {
  await ensureSuiteTables()
  return parseSuite(await getSetting(SUITE_KEY))
}

async function saveSuite(suite: BotSuite) {
  await setSetting(SUITE_KEY, JSON.stringify(suite))
}

export async function setShareBot(botId: number) {
  const suite = await getBotSuite()
  await saveSuite({ ...suite, share: { ...suite.share, botId } })
}

async function resolveChat(botId: number, chatInput: string) {
  const chat = normalizeChat(chatInput)
  if (!chat) throw new Error('Grup geçersiz. Örnek: @grupadi ya da -1001234567890')
  const token = await botToken(botId)
  const info = await callBot<{ id: number; title?: string; username?: string }>(token, 'getChat', { chat_id: chat })
  const member = await callBot<{ status: string }>(token, 'getChatMember', { chat_id: info.id, user_id: Number(token.split(':')[0]) })
  if (!['administrator', 'creator', 'member'].includes(member.status)) throw new Error('Bot bu grupta değil. Önce botu gruba ekle')
  return { id: String(info.id), title: info.title ?? (info.username ? `@${info.username}` : String(info.id)), isAdmin: member.status === 'administrator' || member.status === 'creator' }
}

async function validTargetIds(input: number[]) {
  if (!input.length) return []
  const r = await rows<{ id: number }>(sql`SELECT id FROM tg_targets WHERE id IN ${input}`)
  const known = new Set(r.map((t) => Number(t.id)))
  return input.filter((id) => known.has(id))
}

export async function saveShareSettings(input: { enabled: boolean; botId: number | null; siteOrigin: string }) {
  const suite = await getBotSuite()
  if (input.enabled && !input.botId) throw new Error('Paylaşım botunu seç')
  suite.siteOrigin = input.siteOrigin || suite.siteOrigin
  suite.share = { ...suite.share, enabled: input.enabled, botId: input.botId }
  await saveSuite(suite)
  if (input.enabled) await setSetting('share_last_error', '')
}

/** Adds a sponsor (id empty) or updates an existing one. Each sponsor has its own support group, texts and target channels. */
export async function saveShareRule(input: {
  id: string
  name: string
  enabled: boolean
  sourceChat: string
  trigger: string
  appendText: string
  replyText: string
  targetIds: number[]
  buttons?: unknown
}) {
  const suite = await getBotSuite()
  const botId = suite.share.botId
  if (!botId) throw new Error('Önce yukarıdan paylaşım botunu seçip kaydet')
  if (!input.sourceChat.trim()) throw new Error('Sponsor destek grubunu yaz')
  const badButton = buttonError(input.buttons)
  if (badButton) throw new Error(badButton)
  const existing = suite.share.rules.find((r) => r.id === input.id)
  if (!existing && suite.share.rules.length >= MAX_SHARE_RULES) throw new Error(`En fazla ${MAX_SHARE_RULES} sponsor eklenebilir`)
  const targets = await validTargetIds(input.targetIds)
  if (!targets.length) throw new Error('En az bir hedef kanal seç')
  const chat = await resolveChat(botId, input.sourceChat)
  if (!chat.isAdmin) {
    const me = await callBot<{ can_read_all_group_messages?: boolean }>(await botToken(botId), 'getMe')
    if (!me.can_read_all_group_messages) throw new Error('Bot gruptaki mesajları okuyamıyor. Botu grupta yönetici yap ya da BotFather’da /setprivacy → Disable yap')
  }
  const clash = suite.share.rules.find((r) => r.sourceChat === chat.id && r.id !== existing?.id)
  if (clash) throw new Error(`Bu grup zaten "${clash.name}" sponsoruna bağlı`)
  const rule: ShareRule = {
    id: existing?.id ?? `r${Date.now().toString(36)}`,
    name: input.name.trim().slice(0, 60) || chat.title,
    enabled: input.enabled,
    sourceChat: chat.id,
    sourceTitle: chat.title,
    trigger: input.trigger.trim().slice(0, 40),
    appendText: input.appendText.trim().slice(0, 600),
    replyText: input.replyText.trim().slice(0, 200) || DEFAULT_RULE.replyText,
    targetIds: targets,
    buttons: cleanButtons(input.buttons),
  }
  suite.share.rules = existing ? suite.share.rules.map((r) => (r.id === rule.id ? rule : r)) : [...suite.share.rules, rule]
  await saveSuite(suite)
  return rule
}

export async function deleteShareRule(id: string) {
  const suite = await getBotSuite()
  suite.share.rules = suite.share.rules.filter((r) => r.id !== id)
  await saveSuite(suite)
}

export async function saveOddsSettings(input: { note: string; winText: string; targetIds: number[] }) {
  const suite = await getBotSuite()
  suite.odds = {
    note: input.note.trim().slice(0, 300),
    winText: input.winText.trim().slice(0, 1000) || DEFAULT_SUITE.odds.winText,
    targetIds: await validTargetIds(input.targetIds),
  }
  await saveSuite(suite)
}

export async function saveApprovalSettings(input: {
  enabled: boolean
  botId: number | null
  chatId: string
  templates: Record<ApprovalKind, string>
  siteOrigin: string
}) {
  const suite = await getBotSuite()
  let chatId = suite.approvals.chatId
  let chatTitle = suite.approvals.chatTitle
  if (input.enabled) {
    if (!input.botId) throw new Error('Bildirim botunu seç')
    if (!input.chatId.trim()) throw new Error('Onay grubunu yaz')
    const chat = await resolveChat(input.botId, input.chatId)
    chatId = chat.id
    chatTitle = chat.title
  }
  suite.siteOrigin = input.siteOrigin || suite.siteOrigin
  suite.approvals = {
    enabled: input.enabled,
    botId: input.botId,
    chatId,
    chatTitle,
    templates: {
      market: input.templates.market.trim().slice(0, 1000) || DEFAULT_SUITE.approvals.templates.market,
      task: input.templates.task.trim().slice(0, 1000) || DEFAULT_SUITE.approvals.templates.task,
      complaint: input.templates.complaint.trim().slice(0, 1000) || DEFAULT_SUITE.approvals.templates.complaint,
    },
  }
  await saveSuite(suite)
  return chatTitle
}

// --- Shared helpers --------------------------------------------------------

type TargetRow = { id: number; chat_id: string; title: string; bot_id: number }

async function targetsFor(targetIds: number[], fallbackAll: boolean) {
  const r = targetIds.length
    ? await rows<TargetRow>(sql`SELECT id, chat_id, title, bot_id FROM tg_targets WHERE active AND id IN ${targetIds} ORDER BY id`)
    : fallbackAll
      ? await rows<TargetRow>(sql`SELECT id, chat_id, title, bot_id FROM tg_targets WHERE active ORDER BY id`)
      : []
  const list: { id: number; chatId: string; title: string; token: string }[] = []
  for (const t of r) {
    try {
      list.push({ id: Number(t.id), chatId: String(t.chat_id), title: String(t.title), token: await botToken(Number(t.bot_id)) })
    } catch {
      // Token encrypted with an older secret; the panel already asks to re-add that bot.
    }
  }
  return list
}

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? vars[key] : whole))
}

function postLink(chat: { id: number | string; username?: string }, messageId: number) {
  if (chat.username) return `https://t.me/${chat.username}/${messageId}`
  const id = String(chat.id)
  return id.startsWith('-100') ? `https://t.me/c/${id.slice(4)}/${messageId}` : null
}

export function isOddsText(text: string) {
  const words = FILTER_PRESETS.find((p) => p.id === 'oran')?.words ?? []
  const lower = text.toLocaleLowerCase('tr')
  return words.some((w) => lower.includes(w))
}

/** Note appended to mirrored special-odds posts. Empty when not set. */
export async function oddsMirrorExtras() {
  const suite = await getBotSuite().catch(() => null)
  return { note: suite?.odds.note ?? '', targetIds: suite?.odds.targetIds ?? [] }
}

// --- 32. Post sharing bot --------------------------------------------------

const MEDIA_KEYS = ['photo', 'video', 'document', 'animation', 'audio', 'voice', 'video_note', 'sticker'] as const

function hasMedia(m: TgMessage) {
  const record = m as unknown as Record<string, unknown>
  return MEDIA_KEYS.some((k) => record[k] != null)
}

type AlbumPart = { type: string; fileId: string }

function albumPart(m: TgMessage): { groupId: string; part: AlbumPart } | null {
  const r = m as unknown as Record<string, unknown>
  const groupId = r.media_group_id
  if (!groupId) return null
  const photos = r.photo as { file_id: string }[] | undefined
  if (photos?.length) return { groupId: String(groupId), part: { type: 'photo', fileId: photos[photos.length - 1].file_id } }
  for (const type of ['video', 'document', 'audio'] as const) {
    const file = r[type] as { file_id?: string } | undefined
    if (file?.file_id) return { groupId: String(groupId), part: { type, fileId: file.file_id } }
  }
  return null
}

/** Album items arrive as separate updates; wait briefly so the whole album is recorded before sharing. */
async function albumParts(chatId: string, groupId: string) {
  let last = 0
  for (let attempt = 0; attempt < 6; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    const count = Number((await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM tg_share_album WHERE chat_id = ${chatId} AND group_id = ${groupId}`))[0]?.n ?? 0)
    if (count === last && attempt > 1) break
    last = count
  }
  const r = await rows<{ type: string; file_id: string }>(sql`SELECT type, file_id FROM tg_share_album
    WHERE chat_id = ${chatId} AND group_id = ${groupId} ORDER BY message_id LIMIT 10`)
  return r.map((p) => ({ type: String(p.type), fileId: String(p.file_id) }))
}

function stripTrigger(text: string, trigger: string) {
  if (!trigger) return text.trim()
  const escaped = trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.replace(new RegExp(escaped, 'giu'), '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Post body as HTML with hidden link labels and their ornament rows removed. */
function cleanBody(m: TgMessage, trigger: string) {
  const html = entitiesToCleanHtml(m.text ?? m.caption ?? '', m.entities ?? m.caption_entities ?? [])
  return stripTrigger(html, trigger ? escapeHtml(trigger) : '')
}

/** What the share bot knows about the post besides its words. */
type ShareLook = { sponsor: string; append: string; trigger: string }

/** The sponsor behind a support group, as the support settings name it. Empty for a group that is not a sponsor's. */
async function sponsorOf(chatId: string) {
  try {
    const { getHub } = await import('@/lib/tg-hub')
    return (await getHub()).support.sponsors.find((s) => s.chatId === chatId)?.name.trim() ?? ''
  } catch {
    return ''
  }
}

/**
 * The post in our campaign layout. A post too long for that goes out with the source's own
 * formatting, and as plain text when even that would need cutting (a cut can break a tag).
 */
function composeShare(m: TgMessage, body: string, look: ShareLook, limit: number): { text: string; parse_mode?: 'HTML' } {
  const words = stripTrigger(entitiesToPostText(m.text ?? m.caption ?? '', m.entities ?? m.caption_entities ?? []), look.trigger)
  const post = campaignPost({ siteName: look.sponsor, tagLine: look.sponsor ? 'Sponsorumuz' : '', footer: look.append, body: words })
  if (post.plain.length <= limit) return { text: post.html, parse_mode: 'HTML' }
  const tail = look.append ? `\n\n${escapeHtml(look.append)}` : ''
  if (body.length + tail.length <= limit) return { text: `${body}${tail}`.trim(), parse_mode: 'HTML' }
  return { text: withAppend(stripTags(body), look.append, limit) }
}

function withAppend(body: string, append: string, limit: number) {
  const tail = append ? `\n\n${append}` : ''
  const room = limit - tail.length
  const trimmed = body.length > room ? `${body.slice(0, Math.max(0, room - 1)).trimEnd()}…` : body
  return `${trimmed}${tail}`.trim()
}

/**
 * Handles a message from the sponsor support group. Returns true when the
 * message belonged to that group so other handlers can skip it.
 */
export const SHARE_COMMAND = /^\/(paylas|paylaş|share)(@\w+)?$/i

async function isOwnBot(username: string): Promise<boolean> {
  const found = await rows<{ id: number }>(sql`SELECT id FROM tg_bots WHERE lower(username) = lower(${username}) LIMIT 1`).catch(() => [])
  return found.length > 0
}

export async function handleShareMessage(m: TgMessage, viaBotId: number): Promise<boolean> {
  const suite = await getBotSuite()
  if (!suite.share.enabled || suite.share.botId !== viaBotId) return false
  const share = suite.share.rules.find((r) => r.sourceChat === String(m.chat.id))
  if (!share) return false
  if (!share.enabled) return true
  // Sponsor groups often get their posts from the sponsor's own bot, so only our bots are skipped (to avoid loops).
  if (m.from?.is_bot && m.from.username && (await isOwnBot(m.from.username))) return true

  const incomingPart = albumPart(m)
  if (incomingPart) {
    await rows(sql`INSERT INTO tg_share_album (chat_id, group_id, message_id, type, file_id)
      VALUES (${share.sourceChat}, ${incomingPart.groupId}, ${m.message_id}, ${incomingPart.part.type}, ${incomingPart.part.fileId})
      ON CONFLICT DO NOTHING`).catch((error) => console.error('[share-bot] album record failed', error))
  }

  const raw = m.text ?? m.caption ?? ''
  // Telegram hands a bot in privacy mode only "/" commands, never a "#paylaş" text or another bot's post.
  // "/paylas" as a reply reaches us, and the replied-to post rides along inside the update, even when a bot wrote it.
  const asCommand = SHARE_COMMAND.test(raw.trim())
  if (!asCommand && share.trigger && !raw.toLocaleLowerCase('tr').includes(share.trigger.toLocaleLowerCase('tr'))) return true
  const trigger = m
  let body = asCommand ? '' : cleanBody(m, share.trigger)
  let media = asCommand ? false : hasMedia(m)
  // "#paylaş" sent as a reply shares the replied-to post instead of the bare trigger message.
  if (!media && !body && m.reply_to_message) {
    m = m.reply_to_message
    body = cleanBody(m, share.trigger)
    media = hasMedia(m)
  }
  const sourceToken = await botToken(viaBotId)
  const answer = (lines: TgLine[]) =>
    callBot(sourceToken, 'sendMessage', {
      chat_id: trigger.chat.id,
      text: tgLines(lines.slice(0, 40)),
      reply_parameters: { message_id: trigger.message_id, allow_sending_without_reply: true },
      ...TG_HTML,
    }).catch((error) => console.error('[share-bot] reply failed', error))

  if (!media && !body && !trigger.reply_to_message && trigger.external_reply) {
    await answer([
      ['Bu post ben gruba eklenmeden önce atılmış. Telegram bana o postu göstermiyor, o yüzden paylaşamıyorum.'],
      ['Postu gruba yeniden ilet, sonra yeni mesajı yanıtlayıp ', bold('/paylas'), ' yaz.'],
    ])
    return true
  }
  if (!media && !body) {
    await answer([['Paylaşmak istediğin postu yanıtlayıp ', bold('/paylas'), share.trigger ? ' ya da ' : '', share.trigger ? bold(share.trigger) : '', ' yaz.']])
    return true
  }

  const claimed = await rows<{ id: number }>(sql`INSERT INTO tg_share_log (chat_id, message_id, status)
    VALUES (${share.sourceChat}, ${m.message_id}, 'pending') ON CONFLICT (chat_id, message_id) DO NOTHING RETURNING id`)
  if (!claimed.length) {
    await answer(['Bu post zaten paylaşıldı.'])
    return true
  }

  const look: ShareLook = { sponsor: await sponsorOf(share.sourceChat), append: share.appendText, trigger: share.trigger }
  const targets = await targetsFor(share.targetIds, false)
  const markup = buttonMarkup(share.buttons)
  const links: string[] = []
  const failures: string[] = []
  const group = albumPart(m)
  const album = group ? await albumParts(share.sourceChat, group.groupId) : []

  type ChatInfo = { id: number; type?: string; username?: string; linked_chat_id?: number }
  const infos = new Map<string, ChatInfo>()
  for (const target of targets) {
    infos.set(target.chatId, await callBot<ChatInfo>(sourceToken, 'getChat', { chat_id: target.chatId }).catch(() => ({ id: Number(target.chatId) })))
  }
  // A channel's linked discussion group receives every channel post automatically; posting there too would duplicate it.
  const autoFed = new Set(
    targets
      .map((t) => infos.get(t.chatId))
      .filter((i): i is ChatInfo => i?.type === 'channel' && Boolean(i.linked_chat_id))
      .map((i) => String(i.linked_chat_id)),
  )

  for (const target of targets) {
    if (autoFed.has(target.chatId)) {
      links.push(`${target.title}: kanaldan otomatik düştü`)
      continue
    }
    try {
      let sentId: number
      // What the panel's post list needs to edit or delete this copy later.
      let sentIds: number[]
      // Set when the text went out as its own message under an album; that message is the one edited later.
      let textId: number | null = null
      let sentText: ReturnType<typeof composeShare> | null = null
      if (album.length > 1) {
        // Telegram albums can't carry buttons, so with buttons the text follows the album as its own message.
        const below = share.buttons.length ? composeShare(m, body, look, MESSAGE_LIMIT) : null
        const split = Boolean(below?.text)
        const caption = split ? null : composeShare(m, body, look, CAPTION_LIMIT)
        const sent = await callBot<{ message_id: number }[]>(sourceToken, 'sendMediaGroup', {
          chat_id: target.chatId,
          media: album.map((part, i) => ({
            type: part.type,
            media: part.fileId,
            ...(i === 0 && caption?.text ? { caption: caption.text, ...(caption.parse_mode ? { parse_mode: caption.parse_mode } : {}) } : {}),
          })),
        })
        sentId = sent[0].message_id
        sentIds = sent.map((x) => x.message_id)
        sentText = caption
        if (split && below) {
          const res = await callBot<{ message_id: number }>(sourceToken, 'sendMessage', {
            chat_id: target.chatId,
            ...below,
            ...markup,
            link_preview_options: { is_disabled: true },
          })
          sentIds.push(res.message_id)
          textId = res.message_id
          sentText = below
        }
      } else if (media) {
        // copyMessage only works with the bot that can see the source, so the share bot must also be admin in every target.
        try {
          const c = composeShare(m, body, look, CAPTION_LIMIT)
          const res = await callBot<{ message_id: number }>(sourceToken, 'copyMessage', {
            chat_id: target.chatId,
            from_chat_id: m.chat.id,
            message_id: m.message_id,
            caption: c.text,
            ...(c.parse_mode ? { parse_mode: c.parse_mode } : {}),
            ...markup,
          })
          sentId = res.message_id
          sentText = c
        } catch (error) {
          if (!/caption|can't be edited|message can't be copied/i.test(String((error as Error).message))) throw error
          const res = await callBot<{ message_id: number }>(sourceToken, 'copyMessage', {
            chat_id: target.chatId,
            from_chat_id: m.chat.id,
            message_id: m.message_id,
            ...markup,
          })
          sentId = res.message_id
          if (share.appendText) await callBot(sourceToken, 'sendMessage', { chat_id: target.chatId, text: share.appendText })
        }
        sentIds = [sentId]
      } else {
        sentText = composeShare(m, body, look, MESSAGE_LIMIT)
        const res = await callBot<{ message_id: number }>(sourceToken, 'sendMessage', {
          chat_id: target.chatId,
          ...sentText,
          ...markup,
          link_preview_options: { is_disabled: true },
        })
        sentId = res.message_id
        sentIds = [sentId]
      }
      const { recordAutoPost } = await import('@/lib/tg-posts')
      await recordAutoPost({
        origin: 'share',
        note: share.name || share.sourceTitle || 'Paylaşım kuralı',
        botId: viaBotId,
        chatId: target.chatId,
        chatTitle: target.title,
        ids: sentIds,
        mainId: textId ?? sentId,
        mainMedia: textId == null && (Boolean(media) || album.length > 1),
        text: sentText ? (sentText.parse_mode ? sentText.text : escapeHtml(sentText.text)) : '',
      })
      const link = postLink(infos.get(target.chatId) ?? { id: target.chatId }, sentId)
      links.push(link ? `${target.title}: ${link}` : target.title)
    } catch (error) {
      failures.push(`${target.title}: ${String((error as Error).message)}`)
    }
  }

  const status = links.length ? 'sent' : 'failed'
  const detail = failures.length ? failures.join(' | ').slice(0, 300) : null
  await rows(sql`UPDATE tg_share_log SET status = ${status}, detail = ${detail} WHERE id = ${claimed[0].id}`)

  const failed: TgLine[] = failures.length ? ['', [bold('Gitmeyenler')], ...failures.map((f) => `• ${f}`)] : []
  await answer(
    links.length
      ? [['✅ ', bold(share.replyText.trim().replace(/:$/, '') || 'Paylaşıldı')], ...links.map((l) => `• ${l}`), ...failed]
      : [['⚠️ ', bold('Paylaşılamadı')], detail ?? 'Hedef kanal yok'],
  )
  return true
}

/** Polls updates for a share bot that is not the webhook-connected chat bot. */
export async function pollShareBot(): Promise<{ handled: number; error: string | null }> {
  const suite = await getBotSuite()
  const share = suite.share
  if (!share.enabled || !share.botId) return { handled: 0, error: null }
  const { getChatConfig } = await import('@/lib/telegram-chat')
  const chat = await getChatConfig().catch(() => null)
  if (chat?.botId === share.botId) return { handled: 0, error: null }
  // A bot that already has a Telegram Merkezi webhook receives source posts there instead of polling.
  const { hasHook } = await import('@/lib/tg-hub')
  if (await hasHook(share.botId)) return { handled: 0, error: null }

  let handled = 0
  try {
    const token = await botToken(share.botId)
    const offset = Number((await getSetting('share_offset')) ?? 0)
    const updates = await callBot<TgUpdate[]>(token, 'getUpdates', { offset: offset || undefined, limit: 50, timeout: 0, allowed_updates: ['message'] })
    for (const update of updates) {
      if (update.message) {
        try {
          if (await handleShareMessage(update.message, share.botId)) handled++
        } catch (error) {
          console.error('[share-bot] message failed', error)
        }
      }
      await setSetting('share_offset', String(update.update_id + 1))
    }
    await setSetting('share_last_error', '')
    await setSetting('share_last_run', new Date().toISOString())
    return { handled, error: null }
  } catch (error) {
    let message = String((error as Error).message)
    if (/conflict|webhook/i.test(message)) message = 'Bu botta webhook açık. Paylaşım için canlı sohbet botunu seç ya da farklı bir bot kullan'
    await setSetting('share_last_error', message.slice(0, 300))
    await setSetting('share_last_run', new Date().toISOString())
    return { handled, error: message }
  }
}

export async function shareStatus(): Promise<ShareStatus> {
  await ensureSuiteTables()
  const [err, run, count] = await Promise.all([
    getSetting('share_last_error'),
    getSetting('share_last_run'),
    rows<{ c: string }>(sql`SELECT count(*) AS c FROM tg_share_log WHERE status = 'sent'`),
  ])
  return { lastError: err || null, lastRunAt: run || null, shared: Number(count[0]?.c ?? 0) }
}

// --- 33. Special odds results ----------------------------------------------

export async function listOddsDeals(limit = 30): Promise<OddsDeal[]> {
  await ensureSuiteTables()
  const r = await rows(sql`SELECT id, brand, title, link, created_at, result FROM deals WHERE kind = 'oran' ORDER BY created_at DESC LIMIT ${limit}`)
  return r.map((d) => ({
    id: Number(d.id),
    brand: String(d.brand),
    title: decodeEntities(String(d.title)),
    link: String(d.link),
    createdAt: new Date(String(d.created_at)).toISOString(),
    result: d.result === 'won' || d.result === 'lost' ? d.result : null,
  }))
}

export async function setOddsResult(dealId: number, result: 'won' | 'lost' | null) {
  await ensureSuiteTables()
  const stamp = result ? new Date().toISOString() : null
  if (result !== 'won') {
    const done = await rows(sql`UPDATE deals SET result = ${result}, result_at = ${stamp} WHERE id = ${dealId} AND kind = 'oran' RETURNING id`)
    if (!done.length) throw new Error('Özel oran bulunamadı')
    return { posted: 0 }
  }
  // Only the request that actually turns the deal into a win announces it, however many arrive together.
  const [deal] = await rows<{ brand: string; title: string; link: string }>(
    sql`UPDATE deals SET result = 'won', result_at = ${stamp} WHERE id = ${dealId} AND kind = 'oran' AND result IS DISTINCT FROM 'won' RETURNING brand, title, link`,
  )
  if (!deal) {
    const known = await rows(sql`SELECT 1 FROM deals WHERE id = ${dealId} AND kind = 'oran'`)
    if (!known.length) throw new Error('Özel oran bulunamadı')
    return { posted: 0 }
  }

  const suite = await getBotSuite()
  const text = fill(suite.odds.winText, { marka: deal.brand, baslik: deal.title, link: deal.link })
  const targets = await dropAutoFed(await targetsFor(suite.odds.targetIds, true))
  let posted = 0
  const failures: string[] = []
  for (const t of targets) {
    try {
      await callBot(t.token, 'sendMessage', { chat_id: t.chatId, text: text.slice(0, MESSAGE_LIMIT) })
      posted++
    } catch (error) {
      failures.push(`${t.title}: ${String((error as Error).message)}`)
    }
  }
  if (!posted && targets.length) throw new Error(`Sonuç kaydedildi ama mesaj gönderilemedi. ${failures.join(' | ')}`)
  return { posted }
}

/** Champion podium announcement: goes to every active channel/group the panel has connected. */
export async function broadcastPodium(build: (origin: string) => TgNotice) {
  await ensureSuiteTables()
  const suite = await getBotSuite()
  const notice = build(suite.siteOrigin || '')
  const text = tgNotice(notice)
  let posted = 0
  for (const t of await dropAutoFed(await targetsFor([], true))) {
    try {
      await callBot(t.token, 'sendMessage', { chat_id: t.chatId, text, ...TG_HTML, ...noticeMarkup(notice) })
      posted++
    } catch (error) {
      console.error('[kursu] paylaşılamadı', t.title, (error as Error).message)
    }
  }
  return posted
}

// --- 34. Approval notifier -------------------------------------------------

/** {kullanici} and {sponsor} are filled for sponsor market requests; elsewhere they print "-". */
type ApprovalVars = { uye: string; detay: string; kullanici?: string; sponsor?: string }

async function sendApproval(kind: ApprovalKind, vars: ApprovalVars) {
  const suite = await getBotSuite()
  const a = suite.approvals
  if (!a.enabled || !a.botId || !a.chatId) return
  const token = await botToken(a.botId)
  const text = fill(a.templates[kind], {
    kullanici: '-',
    sponsor: '-',
    ...vars,
    tur: APPROVAL_LABELS[kind],
    tarih: new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }),
    panel: suite.siteOrigin ? `${suite.siteOrigin}/panel` : '/panel',
  })
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: a.chatId, text: text.slice(0, MESSAGE_LIMIT), link_preview_options: { is_disabled: true } }),
    signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
  })
  if (!res.ok) console.error('[approval-bot] send failed', res.status, await res.text().catch(() => ''))
}

/** Never throws: a Telegram outage must not break the member's purchase or claim. */
export async function notifyApproval(kind: ApprovalKind, vars: ApprovalVars) {
  const run = () => sendApproval(kind, vars).catch((error) => console.error('[approval-bot]', error))
  try {
    const { after } = await import('next/server')
    after(run)
  } catch {
    await run()
  }
}

export async function testApproval() {
  const suite = await getBotSuite()
  if (!suite.approvals.enabled) throw new Error('Önce bildirimleri açıp kaydet')
  await sendApproval('market', { uye: 'Test Üye', detay: 'Test ürünü' })
}
