import 'server-only'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { rows, sql } from '@/lib/db'
import { botToken, callBot, ensureTables, entitiesToCleanText } from '@/lib/telegram-mirror'
import { SITE_URL } from '@/lib/seo'
import { askStanding } from '@/lib/tg-standing'
import { TG_HTML, escapeHtml, noticeMarkup, noticePlain, tgMemberMessage, tgNotice, type TgMark, type TgNotice } from '@/lib/tg-format'
import { bodyWithLinks, linkButtons, parseButtons, safeHref, type ChatButton } from '@/lib/chat-links-shared'

export type ChatMessage = {
  id: number
  author: string
  userId: string | null
  text: string
  origin: 'telegram' | 'site'
  createdAt: string
  media: { type: ChatMediaType; url: string } | null
  buttons?: ChatButton[]
  /** The message this one answers, shortened for the quote box. */
  reply?: { id: number; author: string; text: string } | null
}

export type ChatMediaType = 'photo' | 'video' | 'animation'

export type ChatConfig = { botId: number; botUsername: string; chatId: string; title: string; inviteUrl: string | null }

export type ChatFeed = {
  configured: boolean
  title: string | null
  members: number | null
  pinned: string | null
  inviteUrl: string | null
  messages: ChatMessage[]
}

export type ChatLink = { tgName: string; tgUsername: string | null }

type TgUser = { id: number; is_bot?: boolean; first_name?: string; last_name?: string; username?: string }
export type TgEntity = { type: string; offset: number; length: number; url?: string }
export type TgMessage = {
  message_id: number
  from?: TgUser
  chat: { id: number; type: string; title?: string; username?: string }
  sender_chat?: { id: number; type: string }
  author_signature?: string
  media_group_id?: string
  message_thread_id?: number
  is_automatic_forward?: boolean
  forward_origin?: { type: string; chat?: { id: number }; message_id?: number }
  forward_from_chat?: { id: number }
  forward_from_message_id?: number
  reply_to_message?: TgMessage
  /** Set instead of reply_to_message when the replied-to message is one the bot cannot see (sent before it joined, or in another chat). */
  external_reply?: { message_id?: number; chat?: { id: number; type: string } }
  text?: string
  caption?: string
  entities?: TgEntity[]
  caption_entities?: TgEntity[]
  reply_markup?: { inline_keyboard?: { text?: string; url?: string }[][] }
  photo?: { file_id: string; file_size?: number }[]
  video?: { file_id: string; file_size?: number }
  animation?: { file_id: string; file_size?: number }
  sticker?: { emoji?: string }
  pinned_message?: TgMessage
  new_chat_members?: TgUser[]
  video_chat_started?: object
  video_chat_ended?: object
}
export type TgUpdate = { update_id: number; message?: TgMessage; edited_message?: TgMessage; channel_post?: TgMessage }

const MAX_TEXT = 500
const SEND_COOLDOWN_MS = 3000
const LINK_CODE_TTL_MIN = 15
const MEMBER_CACHE_MS = 10 * 60 * 1000

let chatReady: Promise<void> | null = null
export function ensureChatTables() {
  chatReady ??= (async () => {
    await ensureTables()
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_chat_messages (
      id serial PRIMARY KEY, chat_id text NOT NULL, tg_message_id bigint, from_tg_id bigint, user_id text,
      author text NOT NULL, text text NOT NULL, origin text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`)
    await rows(sql`ALTER TABLE tg_chat_messages ADD COLUMN IF NOT EXISTS media_type text`)
    await rows(sql`ALTER TABLE tg_chat_messages ADD COLUMN IF NOT EXISTS media_file_id text`)
    // When the bot last asked Telegram whether the message is still in the group (lib/chat-sync.ts).
    await rows(sql`ALTER TABLE tg_chat_messages ADD COLUMN IF NOT EXISTS checked_at timestamptz`)
    // Link buttons under a post ([{ text, url }]), shown under the message on the site.
    await rows(sql`ALTER TABLE tg_chat_messages ADD COLUMN IF NOT EXISTS buttons text`)
    // The site row this message answers (Telegram reply or the site's "Cevapla").
    await rows(sql`ALTER TABLE tg_chat_messages ADD COLUMN IF NOT EXISTS reply_to int`)
    await rows(sql`CREATE INDEX IF NOT EXISTS tg_chat_messages_chat_idx ON tg_chat_messages (chat_id, id DESC)`)
    await rows(sql`CREATE UNIQUE INDEX IF NOT EXISTS tg_chat_messages_tg_uniq ON tg_chat_messages (chat_id, tg_message_id)
      WHERE tg_message_id IS NOT NULL`)
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_site_removed (chat_id text NOT NULL, tg_message_id bigint NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (chat_id, tg_message_id))`)
    await rows(sql`CREATE TABLE IF NOT EXISTS chat_mutes (
      tg_id bigint PRIMARY KEY, user_id text, name text NOT NULL, until timestamptz NOT NULL,
      by_id text NOT NULL, by_name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`)
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_links (
      user_id text PRIMARY KEY, tg_id bigint NOT NULL UNIQUE, tg_username text, tg_name text NOT NULL,
      linked_at timestamptz NOT NULL DEFAULT now())`)
    await rows(sql`CREATE TABLE IF NOT EXISTS tg_link_codes (
      code text PRIMARY KEY, user_id text NOT NULL, expires_at timestamptz NOT NULL)`)
  })().catch((error) => {
    chatReady = null
    throw error
  })
  return chatReady
}

async function getSettings(keys: string[]) {
  if (!keys.length) return {} as Record<string, string | undefined>
  const r = await rows<{ key: string; value: string }>(sql`SELECT key, value FROM tg_settings WHERE key IN ${keys}`)
  return Object.fromEntries(r.map((s) => [s.key, s.value])) as Record<string, string | undefined>
}

async function setSetting(key: string, value: string) {
  await rows(sql`INSERT INTO tg_settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`)
}

async function clearSettings(keys: string[]) {
  if (!keys.length) return
  await rows(sql`DELETE FROM tg_settings WHERE key IN ${keys}`)
}

const CHAT_KEYS = ['chat_bot_id', 'chat_bot_username', 'chat_id', 'chat_title', 'chat_invite']

export async function getChatConfig(): Promise<ChatConfig | null> {
  await ensureChatTables()
  const s = await getSettings(CHAT_KEYS)
  if (!s.chat_bot_id || !s.chat_id) return null
  return {
    botId: Number(s.chat_bot_id),
    botUsername: s.chat_bot_username ?? '',
    chatId: s.chat_id,
    title: s.chat_title ?? 'Telegram',
    inviteUrl: s.chat_invite ?? null,
  }
}

export { escapeHtml }

export function displayName(u?: TgUser) {
  if (!u) return 'Telegram'
  const full = [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
  return (full || u.username || 'Telegram').slice(0, 40)
}

/** Message body with hidden-link labels and their ornament rows removed, like every other site feed. */
export function cleanBody(m: TgMessage) {
  return entitiesToCleanText(m.text ?? m.caption ?? '', m.entities ?? m.caption_entities ?? [])
}

export function messageText(m: TgMessage) {
  return labelled(m, cleanBody(m))
}

function labelled(m: TgMessage, body: string) {
  if (m.photo) return body ? `[Fotoğraf] ${body}` : '[Fotoğraf]'
  if (m.video) return body ? `[Video] ${body}` : '[Video]'
  if (m.animation) return body ? `[GIF] ${body}` : '[GIF]'
  if (m.sticker) return m.sticker.emoji ?? '[Çıkartma]'
  return body
}

/** What the site chat stores for a group message: hidden links kept as `[label](url)`, plus its link buttons. */
function feedEntry(m: TgMessage, withMedia: boolean) {
  const body = bodyWithLinks(m.text ?? m.caption ?? '', m.entities ?? m.caption_entities ?? [])
  const buttons = linkButtons(m.reply_markup)
  return { text: withMedia ? body : labelled(m, body), buttons: buttons.length ? JSON.stringify(buttons) : null }
}

/** Bot API getFile refuses files over 20 MB, so larger videos stay as a text label. */
const MAX_MEDIA_BYTES = 20 * 1024 * 1024

function chatMedia(m: TgMessage): { type: ChatMediaType; fileId: string } | null {
  const fits = (f?: { file_size?: number }) => !f?.file_size || f.file_size <= MAX_MEDIA_BYTES
  if (m.photo?.length) {
    const best = [...m.photo].reverse().find(fits)
    return best ? { type: 'photo', fileId: best.file_id } : null
  }
  if (m.animation && fits(m.animation)) return { type: 'animation', fileId: m.animation.file_id }
  if (m.video && fits(m.video)) return { type: 'video', fileId: m.video.file_id }
  return null
}

/** Fresh download URL for a stored chat attachment; Telegram file links expire, file ids do not. */
export async function chatMediaSource(id: number) {
  const config = await getChatConfig()
  if (!config) return null
  const r = await rows<{ media_type: string | null; media_file_id: string | null }>(sql`SELECT media_type, media_file_id
    FROM tg_chat_messages WHERE id = ${id} AND chat_id = ${config.chatId}`)
  const fileId = r[0]?.media_file_id
  if (!fileId) return null
  const token = await botToken(config.botId)
  const file = await callBot<{ file_path?: string }>(token, 'getFile', { file_id: fileId })
  if (!file.file_path) return null
  return { url: `https://api.telegram.org/file/bot${token}/${file.file_path}`, type: String(r[0].media_type) as ChatMediaType }
}

// --- Admin setup ---------------------------------------------------------

export async function connectChat(botId: number, chatInput: string, siteOrigin: string) {
  await ensureChatTables()
  const chat = chatInput.trim()
  const chatRef = /^-?\d{5,20}$/.test(chat) ? chat : `@${chat.replace(/^https?:\/\/(t|telegram)\.me\//i, '').replace(/^@/, '').split(/[/?#]/)[0]}`
  const token = await botToken(botId)
  const me = await callBot<{ id: number; username: string; can_read_all_group_messages?: boolean }>(token, 'getMe')
  const info = await callBot<{ id: number; type: string; title?: string; username?: string; invite_link?: string }>(token, 'getChat', { chat_id: chatRef })
  if (info.type !== 'group' && info.type !== 'supergroup') throw new Error('Bu bir sohbet grubu değil. Kanal değil, üyelerin yazabildiği grubu seç')
  const member = await callBot<{ status: string }>(token, 'getChatMember', { chat_id: info.id, user_id: me.id })
  const isAdmin = member.status === 'administrator' || member.status === 'creator'
  if (!isAdmin && !me.can_read_all_group_messages) {
    throw new Error('Bot gruptaki mesajları okuyamıyor. Botu grupta yönetici yap ya da BotFather’da /setprivacy → Disable yap')
  }
  if (!['administrator', 'creator', 'member'].includes(member.status)) throw new Error('Bot bu grupta değil. Önce botu gruba ekle')

  const secret = randomBytes(24).toString('base64url')
  await callBot(token, 'setWebhook', {
    url: `${siteOrigin}/api/telegram/webhook`,
    secret_token: secret,
    allowed_updates: ['message', 'edited_message', 'channel_post', 'callback_query', 'chat_join_request'],
    drop_pending_updates: true,
  })

  const invite = info.username ? `https://t.me/${info.username}` : (info.invite_link ?? null)
  await setSetting('chat_bot_id', String(botId))
  await setSetting('chat_bot_username', me.username)
  await setSetting('chat_id', String(info.id))
  await setSetting('chat_title', info.title ?? 'Telegram')
  await setSetting('chat_secret', secret)
  if (invite) await setSetting('chat_invite', invite)
  else await clearSettings(['chat_invite'])
  await clearSettings(['chat_members', 'chat_members_at'])
  return info.title ?? 'Telegram'
}

export async function disconnectChat() {
  const config = await getChatConfig()
  if (config) {
    try {
      await callBot(await botToken(config.botId), 'deleteWebhook')
    } catch {
      // The bot may already be removed; clearing local settings is what matters.
    }
  }
  await clearSettings([...CHAT_KEYS, 'chat_secret', 'chat_pinned', 'chat_members', 'chat_members_at'])
}

export async function chatStatus() {
  const config = await getChatConfig()
  if (!config) return null
  let webhook: { url: string; pending: number; lastError: string | null } | null = null
  try {
    const info = await callBot<{ url: string; pending_update_count: number; last_error_message?: string }>(await botToken(config.botId), 'getWebhookInfo')
    webhook = { url: info.url, pending: info.pending_update_count, lastError: info.last_error_message ?? null }
  } catch {
    webhook = null
  }
  const [{ count }] = await rows<{ count: string }>(sql`SELECT count(*) FROM tg_chat_messages WHERE chat_id = ${config.chatId}`)
  const [{ linked }] = await rows<{ linked: string }>(sql`SELECT count(*) AS linked FROM tg_links`)
  return { ...config, webhook, messageCount: Number(count), linkedMembers: Number(linked) }
}

// --- Webhook ---------------------------------------------------------------

export async function verifyWebhookSecret(header: string | null) {
  await ensureChatTables()
  const { chat_secret: secret } = await getSettings(['chat_secret'])
  if (!secret || !header) return false
  const a = Buffer.from(secret)
  const b = Buffer.from(header)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * A message edited in the group reads the same way on the site. One edited into something the bridge
 * filter refuses leaves both places, exactly as if it had been written that way.
 */
async function handleEdit(m: TgMessage, config: ChatConfig) {
  if (!m.from || m.from.is_bot || String(m.chat.id) !== config.chatId) return
  const media = chatMedia(m)
  const { text, buttons } = feedEntry(m, Boolean(media))
  if (!text && !media) return
  const { screenMirror, dropBridgeSpam } = await import('@/lib/tg-guard')
  const chatToken = await botToken(config.botId)
  const spam = await screenMirror(chatToken, m).catch(() => null)
  if (spam) {
    await dropBridgeSpam(chatToken, m, spam).catch(() => null)
    return
  }
  await rows(sql`UPDATE tg_chat_messages SET text = ${text.slice(0, 1500)}, media_type = ${media?.type ?? null}, media_file_id = ${media?.fileId ?? null},
      buttons = ${buttons}
    WHERE chat_id = ${config.chatId} AND tg_message_id = ${m.message_id} AND origin = 'telegram'`)
}

/** Last identity written per Telegram id on this server, so a chatty member costs one write, not one per message. */
const knownIdentity = new Map<number, string>()

/**
 * Keeps a linked account's @username and name current. Telegram lets people change their username
 * at any time and the link only stored it once, so panel searches by @username went stale.
 */
export async function noteTgIdentity(u: { id: number; first_name?: string; last_name?: string; username?: string }) {
  const username = u.username?.trim() || null
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ').trim()
  const key = `${username ?? ''}|${name}`
  if (knownIdentity.get(u.id) === key) return
  await rows(sql`UPDATE tg_links SET tg_username = ${username}, tg_name = CASE WHEN ${name} = '' THEN tg_name ELSE ${name} END
    WHERE tg_id = ${u.id} AND (tg_username IS DISTINCT FROM ${username} OR (${name} <> '' AND tg_name IS DISTINCT FROM ${name}))`)
  if (knownIdentity.size > 5000) knownIdentity.clear()
  knownIdentity.set(u.id, key)
}

/** Asks Telegram for the account's current public username and stores it. Works once the person has talked to the bot. */
export async function refreshTgIdentity(tgId: number) {
  const config = await getChatConfig()
  if (!config) return
  const token = await botToken(config.botId)
  const info = await callBot<{ id: number; first_name?: string; last_name?: string; username?: string }>(token, 'getChat', { chat_id: tgId }).catch(() => null)
  if (info?.id === tgId) await noteTgIdentity(info)
}

export async function handleUpdate(update: TgUpdate) {
  if (update.edited_message) {
    const chat = await getChatConfig()
    if (chat) await handleEdit(update.edited_message, chat)
    return
  }
  const post = update.message ?? update.channel_post
  if (!post) return
  const config = await getChatConfig()
  if (!config) return
  if (post.video_chat_started || post.video_chat_ended) {
    const { handleVideoChat } = await import('@/lib/member-streams')
    await handleVideoChat(post, config.botId)
    return
  }
  const m = update.message
  if (!m) return
  if (m.chat.type !== 'private') {
    // Imported lazily to keep telegram-bots out of the chat module's import graph.
    const { handleShareMessage } = await import('@/lib/telegram-bots')
    if (await handleShareMessage(m, config.botId)) return
  }
  if (!m.from || m.from.is_bot) return
  await noteTgIdentity(m.from).catch(() => {})

  if (m.chat.type === 'private') {
    const code = m.text?.match(/^\/start\s+([A-Za-z0-9_-]{8,64})$/)?.[1]
    const token = await botToken(config.botId)
    const reply = (text: string) => callBot(token, 'sendMessage', { chat_id: m.chat.id, text })
    if (!code) {
      await reply('Merhaba! Hesabını bağlamak için sitedeki sohbet panelinden "Telegram’ı bağla" butonuna bas.')
      return
    }
    const linked = await linkWithCode(code, m.from)
    await reply(linked ? 'Hesabın bağlandı! Artık siteden sohbete yazabilirsin.' : 'Bu bağlantı kodu geçersiz ya da süresi dolmuş. Siteden yeni kod al.')
    return
  }

  if (String(m.chat.id) !== config.chatId) {
    // Imported lazily: telegram-channels depends on this module.
    const { handleDiscussionMessage } = await import('@/lib/telegram-channels')
    await handleDiscussionMessage(m)
    return
  }

  if (m.pinned_message) {
    const pinned = messageText(m.pinned_message)
    if (pinned) await setSetting('chat_pinned', pinned.slice(0, 300))
    return
  }
  if (m.new_chat_members) return

  const media = chatMedia(m)
  const { text, buttons } = feedEntry(m, Boolean(media))
  if (!text && !media) return
  const { screenMirror, dropBridgeSpam } = await import('@/lib/tg-guard')
  const chatToken = await botToken(config.botId)
  const spam = await screenMirror(chatToken, m).catch(() => null)
  if (spam) {
    await dropBridgeSpam(chatToken, m, spam).catch(() => null)
    return
  }
  const link = await rows<{ user_id: string }>(sql`SELECT user_id FROM tg_links WHERE tg_id = ${m.from.id}`)
  // The guard bot gets the same update in parallel; skip anything it already removed from the group.
  const answered = m.reply_to_message?.message_id ?? null
  await rows(sql`INSERT INTO tg_chat_messages (chat_id, tg_message_id, from_tg_id, user_id, author, text, origin, media_type, media_file_id, buttons, reply_to)
    SELECT ${config.chatId}, ${m.message_id}, ${m.from.id}, ${link[0]?.user_id ?? null}, ${displayName(m.from)},
      ${text.slice(0, 1500)}, 'telegram', ${media?.type ?? null}, ${media?.fileId ?? null}, ${buttons},
      (SELECT id FROM tg_chat_messages WHERE chat_id = ${config.chatId} AND tg_message_id = ${answered} LIMIT 1)
    WHERE NOT EXISTS (SELECT 1 FROM tg_site_removed WHERE chat_id = ${config.chatId} AND tg_message_id = ${m.message_id})
      AND NOT EXISTS (SELECT 1 FROM chat_mutes WHERE tg_id = ${m.from.id} AND until > now())
    ON CONFLICT DO NOTHING`)
}

// --- Account linking -------------------------------------------------------

export async function getLink(userId: string): Promise<ChatLink | null> {
  await ensureChatTables()
  const r = await rows<{ tg_name: string; tg_username: string | null }>(sql`SELECT tg_name, tg_username FROM tg_links WHERE user_id = ${userId}`)
  return r[0] ? { tgName: r[0].tg_name, tgUsername: r[0].tg_username } : null
}

export async function createLinkCode(userId: string) {
  const config = await getChatConfig()
  if (!config) throw new Error('Sohbet grubu henüz bağlanmadı.')
  await rows(sql`DELETE FROM tg_link_codes WHERE user_id = ${userId} OR expires_at < now()`)
  const code = randomBytes(12).toString('base64url')
  await rows(sql`INSERT INTO tg_link_codes (code, user_id, expires_at)
    VALUES (${code}, ${userId}, now() + make_interval(mins => ${LINK_CODE_TTL_MIN}))`)
  return `https://t.me/${config.botUsername}?start=${code}`
}

async function linkWithCode(code: string, from: TgUser) {
  const r = await rows<{ user_id: string }>(sql`DELETE FROM tg_link_codes WHERE code = ${code} AND expires_at > now() RETURNING user_id`)
  const userId = r[0]?.user_id
  if (!userId) return false
  await rows(sql`DELETE FROM tg_links WHERE tg_id = ${from.id} AND user_id <> ${userId}`)
  await rows(sql`INSERT INTO tg_links (user_id, tg_id, tg_username, tg_name) VALUES (${userId}, ${from.id}, ${from.username ?? null}, ${displayName(from)})
    ON CONFLICT (user_id) DO UPDATE SET tg_id = EXCLUDED.tg_id, tg_username = EXCLUDED.tg_username, tg_name = EXCLUDED.tg_name, linked_at = now()`)
  return true
}

const JOINED_CACHE_MS = 5 * 60 * 1000
const NOT_JOINED_CACHE_MS = 8_000
const joinedCache = new Map<string, { at: number; joined: boolean }>()

const FRESH_GAP_MS = 3_000
const NOT_IN = { joined: false, uncertain: false }

/**
 * `uncertain` means Telegram could not be asked, so the person must not be told they have not joined.
 * `fresh` looks again instead of trusting what was remembered, at most once every few seconds per person.
 */
export async function groupStanding(userId: string, fresh = false) {
  const hit = joinedCache.get(userId)
  const keep = fresh ? FRESH_GAP_MS : hit?.joined ? JOINED_CACHE_MS : NOT_JOINED_CACHE_MS
  if (hit && Date.now() - hit.at < keep) return { joined: hit.joined, uncertain: false }
  const config = await getChatConfig()
  if (!config) return NOT_IN
  const link = await rows<{ tg_id: string }>(sql`SELECT tg_id FROM tg_links WHERE user_id = ${userId}`)
  if (!link[0]) return NOT_IN
  const standing = await askStanding(config.chatId, Number(link[0].tg_id), config.botId, fresh)
  if (standing === 'unknown') return { joined: hit?.joined ?? false, uncertain: !hit?.joined }
  const joined = standing === 'in'
  joinedCache.set(userId, { at: Date.now(), joined })
  return { joined, uncertain: false }
}

export async function unlink(userId: string) {
  await ensureChatTables()
  await rows(sql`DELETE FROM tg_links WHERE user_id = ${userId}`)
}

// --- Feed & sending --------------------------------------------------------

async function memberCount(config: ChatConfig) {
  const s = await getSettings(['chat_members', 'chat_members_at'])
  if (s.chat_members && Date.now() - Number(s.chat_members_at) < MEMBER_CACHE_MS) return Number(s.chat_members)
  try {
    const count = await callBot<number>(await botToken(config.botId), 'getChatMemberCount', { chat_id: config.chatId })
    await setSetting('chat_members', String(count))
    await setSetting('chat_members_at', String(Date.now()))
    return count
  } catch {
    return s.chat_members ? Number(s.chat_members) : null
  }
}

export async function getFeed(): Promise<ChatFeed> {
  const config = await getChatConfig()
  if (!config) return { configured: false, title: null, members: null, pinned: null, inviteUrl: null, messages: [] }
  const [members, settings, r] = await Promise.all([
    memberCount(config),
    getSettings(['chat_pinned']),
    rows(sql`SELECT m.id, m.author, m.user_id, m.text, m.origin, m.created_at, m.media_type, m.buttons,
        q.id AS q_id, q.author AS q_author, left(q.text, 140) AS q_text, q.media_type AS q_media
      FROM tg_chat_messages m LEFT JOIN tg_chat_messages q ON q.id = m.reply_to
      WHERE m.chat_id = ${config.chatId} ORDER BY m.id DESC LIMIT 50`),
  ])
  return {
    configured: true,
    title: config.title,
    members,
    pinned: settings.chat_pinned ?? null,
    inviteUrl: config.inviteUrl,
    messages: r.reverse().map((m) => ({
      id: Number(m.id),
      author: String(m.author),
      userId: m.user_id ? String(m.user_id) : null,
      text: String(m.text),
      origin: m.origin === 'site' ? 'site' : 'telegram',
      createdAt: new Date(String(m.created_at)).toISOString(),
      media: m.media_type ? { type: String(m.media_type) as ChatMediaType, url: `/api/chat/media/${Number(m.id)}` } : null,
      buttons: parseButtons(m.buttons),
      reply: m.q_id
        ? { id: Number(m.q_id), author: String(m.q_author), text: String(m.q_text ?? '') || (m.q_media ? 'Görsel' : '') }
        : null,
    })),
  }
}

export async function sendFromSite(userId: string, rawText: string, replyTo?: number | null) {
  const text = rawText.replace(/\s+/g, ' ').trim()
  if (!text) throw new Error('Mesaj boş olamaz.')
  if (text.length > MAX_TEXT) throw new Error(`Mesaj en fazla ${MAX_TEXT} karakter olabilir.`)
  const config = await getChatConfig()
  if (!config) throw new Error('Sohbet grubu henüz bağlanmadı.')

  const link = await rows<{ tg_id: string; tg_name: string }>(sql`SELECT tg_id, tg_name FROM tg_links WHERE user_id = ${userId}`)
  if (!link[0]) throw new Error('Yazmak için önce Telegram hesabını bağla.')

  const { mutedUntil } = await import('@/lib/chat-mod')
  const until = await mutedUntil(Number(link[0].tg_id))
  if (until) {
    const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60_000))
    const left = minutes >= 60 ? `${Math.ceil(minutes / 60)} saat` : `${minutes} dakika`
    throw new Error(`Sohbette susturuldun. Yaklaşık ${left} sonra yeniden yazabilirsin.`)
  }

  const last = await rows<{ created_at: string }>(sql`SELECT created_at FROM tg_chat_messages
    WHERE user_id = ${userId} AND origin = 'site' ORDER BY id DESC LIMIT 1`)
  if (last[0] && Date.now() - new Date(last[0].created_at).getTime() < SEND_COOLDOWN_MS) throw new Error('Biraz yavaş kanka, birkaç saniye bekle.')

  const [repeat] = await rows<{ n: string }>(sql`SELECT count(*) AS n FROM tg_chat_messages
    WHERE user_id = ${userId} AND origin = 'site' AND lower(text) = lower(${text}) AND created_at > now() - interval '10 minutes'`)
  if (Number(repeat?.n ?? 0) >= 2) throw new Error('Aynı mesajı tekrar tekrar gönderemezsin.')

  const { checkSiteText, siteStrike } = await import('@/lib/tg-guard')
  const token = await botToken(config.botId)
  const blocked = await checkSiteText(text)
  if (blocked) {
    await siteStrike(Number(link[0].tg_id), config.chatId, token, link[0].tg_name, blocked).catch(() => null)
    throw new Error(blocked)
  }

  const member = await callBot<{ status: string; can_send_messages?: boolean }>(token, 'getChatMember', {
    chat_id: config.chatId,
    user_id: Number(link[0].tg_id),
  }).catch(() => ({ status: 'left' }) as { status: string; can_send_messages?: boolean })
  if (['left', 'kicked'].includes(member.status)) {
    joinedCache.set(userId, { at: Date.now(), joined: false })
    throw new Error('Yazabilmek için önce Telegram sohbet grubuna katılmalısın.')
  }
  if (member.status === 'restricted' && member.can_send_messages === false) throw new Error('Bu grupta yazma iznin kısıtlanmış.')

  const author = (await siteAuthor(userId)) || link[0].tg_name
  const target = Number.isInteger(replyTo) && Number(replyTo) > 0
    ? (await rows<{ id: number; tg_message_id: string | null }>(sql`SELECT id, tg_message_id FROM tg_chat_messages
        WHERE id = ${Number(replyTo)} AND chat_id = ${config.chatId}`))[0] ?? null
    : null
  const sent = await callBot<{ message_id: number }>(token, 'sendMessage', {
    chat_id: config.chatId,
    text: tgMemberMessage(author, await memberMark(userId), text),
    ...TG_HTML,
    ...(target?.tg_message_id
      ? { reply_parameters: { message_id: Number(target.tg_message_id), allow_sending_without_reply: true } }
      : {}),
  })
  await rows(sql`INSERT INTO tg_chat_messages (chat_id, tg_message_id, from_tg_id, user_id, author, text, origin, reply_to)
    VALUES (${config.chatId}, ${sent.message_id}, ${Number(link[0].tg_id)}, ${userId}, ${author}, ${text}, 'site', ${target ? Number(target.id) : null})
    ON CONFLICT DO NOTHING`)
}

/** The member's name on the site; a site message is signed with it, not with their Telegram display name. */
export async function siteAuthor(userId: string): Promise<string> {
  const [u] = await rows<{ name: string | null }>(sql`SELECT coalesce(nullif(to_jsonb(u) ->> 'username', ''), u.name) AS name FROM "user" u WHERE u.id = ${userId}`).catch(
    () => [] as { name: string | null }[],
  )
  return String(u?.name ?? '').trim()
}

/** The role or badge written next to the member's name in Telegram. A failed lookup sends the message without one. */
export async function memberMark(userId: string): Promise<TgMark | null> {
  try {
    const { chatMarkOf } = await import('@/lib/badge-value')
    return await chatMarkOf(userId)
  } catch (error) {
    console.error('[chat] rozet okunamadı, mesaj rozetsiz gidiyor', userId, error)
    return null
  }
}

/**
 * System announcement posted by the bot into the group and the on-site chat feed. A button given as
 * a site path ("/") opens the site; the site feed shows the same button under the words.
 */
export async function announceToChat(notice: TgNotice, author = 'Jako') {
  const config = await getChatConfig()
  if (!config) return
  await ensureChatTables()
  const token = await botToken(config.botId)
  const button = notice.button && { ...notice.button, url: notice.button.url.startsWith('/') ? `${SITE_URL}${notice.button.url}` : notice.button.url }
  const sent = await callBot<{ message_id: number }>(token, 'sendMessage', {
    chat_id: config.chatId,
    text: tgNotice(notice),
    ...TG_HTML,
    ...noticeMarkup({ ...notice, button }),
  }).catch(() => null)
  const href = safeHref(button?.url)
  const buttons = button && href ? JSON.stringify([{ text: button.text, url: href }]) : null
  await rows(sql`INSERT INTO tg_chat_messages (chat_id, tg_message_id, from_tg_id, user_id, author, text, origin, buttons)
    VALUES (${config.chatId}, ${sent?.message_id ?? null}, NULL, NULL, ${author}, ${noticePlain(notice)}, 'site', ${buttons})
    ON CONFLICT DO NOTHING`)
}
