import 'server-only'
import { rows, sql } from '@/lib/db'
import { SITE_URL } from '@/lib/seo'
import { listPublicSponsors } from '@/lib/sites'
import { callBot } from '@/lib/telegram-mirror'
import type { TgMessage } from '@/lib/telegram-chat'
import { withPresets, type HubConfig, type ReplyRule } from '@/lib/tg-hub-shared'
import { MAX_PER_ROW, type ButtonStyle, type PostButton } from '@/lib/tg-buttons'

type Kind = 'site' | 'sponsor'
type Button = { text: string; url: string }
type TgButton = Button & { style?: ButtonStyle; icon_custom_emoji_id?: string }

const REPLY_LIFE_MINUTES = 10
/** A wave of joins gets one greeting, not one per person. */
const WELCOME_GAP_SECONDS = 20

let ready: Promise<unknown> | null = null
function ensureTable() {
  ready ??= rows(sql`CREATE TABLE IF NOT EXISTS tg_autoreply_last (
    chat_id text NOT NULL, kind text NOT NULL, sent_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (chat_id, kind))`).catch((error) => {
    ready = null
    throw error
  })
  return ready
}

function fold(text: string) {
  return text.toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ü/g, 'u')
}

/** Sponsor wins over site because "sponsor siteleri" is a request for the list, not our address. */
export function detectKind(text: string): Kind | null {
  const t = fold(text)
  if (/sponsor/.test(t)) return 'sponsor'
  if (/site/.test(t)) return 'site'
  return null
}

const words = (text: string) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * A trigger matches at the start of a word, so "bonus" also answers "bonuslar" but not "abonus".
 * The first matching rule in the list wins.
 */
export function matchRule(rules: ReplyRule[] | undefined, text: string): ReplyRule | null {
  const hay = ` ${words(text)}`
  for (const rule of rules ?? []) {
    if (!rule.enabled || !rule.text.trim()) continue
    if (rule.words.some((w) => words(w) && hay.includes(` ${words(w)}`))) return rule
  }
  return null
}

/** Atomic per-chat cooldown so a busy chat cannot make the bot repeat itself. */
async function claimSlot(chatId: string, kind: string, cooldown: number) {
  const r = await rows(sql`INSERT INTO tg_autoreply_last (chat_id, kind, sent_at) VALUES (${chatId}, ${kind}, now())
    ON CONFLICT (chat_id, kind) DO UPDATE SET sent_at = now()
    WHERE tg_autoreply_last.sent_at < now() - make_interval(secs => ${cooldown})
    RETURNING chat_id`)
  return r.length > 0
}

function pairs(buttons: Button[]) {
  const out: Button[][] = []
  for (let i = 0; i < buttons.length; i += 2) out.push(buttons.slice(i, i + 2))
  return out
}

// Serverless functions freeze after responding, so cleanup is queued for the background tick.
const deleteLater = (chatId: string, messageId: number, minutes: number) =>
  rows(sql`INSERT INTO tg_autodel (chat_id, message_id, due_at) VALUES (${chatId}, ${messageId}, now() + make_interval(mins => ${minutes}))`).catch(() => null)

export async function autoReply(hub: HubConfig, token: string, m: TgMessage, text: string) {
  const cfg = hub.autoReply
  if (!cfg?.enabled || !text || text.startsWith('/')) return
  // The admin's own rules come first: they are more specific than the two built-in words.
  const rule = matchRule(withPresets(cfg).rules, text)
  // A sponsor's own name is more specific than the word 'sponsor', so it is looked at first.
  const named = rule || cfg.sponsorNames === false ? null : await sponsorByName(cfg, text)
  const kind = rule || named ? null : detectKind(text)
  if (!rule && !named && !kind) return
  await ensureTable()
  const slot = rule ? `r:${rule.id}` : named ? `s:${named.id}` : kind!
  if (!(await claimSlot(String(m.chat.id), slot, cfg.cooldownSeconds))) return

  const siteUrl = cfg.siteUrl || SITE_URL
  const chatId = String(m.chat.id)
  const reply = { message_id: m.message_id, allow_sending_without_reply: true }
  if (named) {
    const sent = await sendCard(token, chatId, named.entry, reply)
    if (sent) await deleteLater(chatId, sent.message_id, REPLY_LIFE_MINUTES)
    return
  }
  let body: string
  let keyboard: TgButton[][]
  if (rule) {
    body = rule.text
    keyboard = rule.rich?.length ? postRows(rule.rich.map((b) => ({ ...b, url: onSite(b.url, siteUrl) }))) : pairs(rule.buttons)
    const photo = absolute(rule.photo)
    if (photo) {
      const sent = await callBot<{ message_id: number }>(token, 'sendPhoto', {
        chat_id: m.chat.id,
        photo,
        caption: body.slice(0, 1024),
        reply_parameters: reply,
        reply_markup: keyboard.length ? { inline_keyboard: keyboard } : undefined,
      }).catch(() => null)
      if (sent) {
        await deleteLater(chatId, sent.message_id, REPLY_LIFE_MINUTES)
        return
      }
      // A picture Telegram cannot fetch must not swallow the answer: it goes out as text below.
    }
  } else if (kind === 'site') {
    body = cfg.siteText
    const own = cfg.siteButtons ?? []
    keyboard = own.length ? postRows(own) : [[{ text: 'Alkanka’ya git', url: siteUrl }]]
  } else {
    const entries = await sponsorEntries(cfg)
    const tail = sponsorTail(cfg, siteUrl)
    if (cfg.sponsorMode === 'cards' && entries.length) {
      // Telegram allows no buttons on an album, so each sponsor is its own message with its own button.
      let first = true
      for (const e of entries) {
        const sent = await sendCard(token, chatId, e, first ? reply : undefined)
        if (sent) await deleteLater(chatId, sent.message_id, REPLY_LIFE_MINUTES)
        first = false
      }
      body = cfg.sponsorText
      keyboard = tail
      const summary = await callBot<{ message_id: number }>(token, 'sendMessage', {
        chat_id: m.chat.id,
        text: body,
        reply_markup: keyboard.length ? { inline_keyboard: keyboard } : undefined,
        link_preview_options: { is_disabled: true },
        disable_notification: true,
      }).catch(() => null)
      if (summary) await deleteLater(chatId, summary.message_id, REPLY_LIFE_MINUTES)
      return
    }
    body = cfg.sponsorText
    keyboard = [...postRows(entries.map((e, i) => ({ text: e.label, url: e.url, style: e.style, emoji: e.emoji, beside: i % 2 === 1 }))), ...tail]
  }

  const sent = await callBot<{ message_id: number }>(token, 'sendMessage', {
    chat_id: m.chat.id,
    text: body,
    reply_parameters: reply,
    reply_markup: keyboard.length ? { inline_keyboard: keyboard } : undefined,
    link_preview_options: { is_disabled: true },
  }).catch(() => null)
  if (sent) await deleteLater(chatId, sent.message_id, REPLY_LIFE_MINUTES)
}

type SponsorEntry = { label: string; url: string; photo: string; caption: string; style?: ButtonStyle; emoji?: string }

const absolute = (path: string | undefined) => {
  const p = (path ?? '').trim()
  if (!p) return ''
  if (/^https?:\/\//i.test(p)) return p
  return p.startsWith('/') ? `${SITE_URL.replace(/\/$/, '')}${p}` : ''
}

/**
 * The panel's list sets the order and the overrides; a sponsor switched off there is left out.
 * A sponsor added to the site after the list was saved is shown at the end, so a new one is never missing.
 */
async function sponsorEntries(cfg: HubConfig['autoReply']): Promise<SponsorEntry[]> {
  const all = await listPublicSponsors().catch(() => [])
  const items = cfg.sponsorItems ?? []
  const byId = new Map(items.map((i) => [i.id, i]))
  const known = new Map(all.map((s) => [String(s.id), s]))
  const order = [...items.map((i) => i.id).filter((id) => known.has(id)), ...all.map((s) => String(s.id)).filter((id) => !byId.has(id))]
  const out: SponsorEntry[] = []
  for (const id of order) {
    const item = byId.get(id)
    if (item && !item.enabled) continue
    const s = known.get(id)!
    out.push({
      label: item?.label || s.name,
      url: item?.url || `${SITE_URL}/git/${encodeURIComponent(id)}`,
      photo: item?.photo || absolute(s.logoUrl),
      caption: item?.caption || s.name,
      style: item?.style,
      emoji: item?.emoji,
    })
    if (out.length >= cfg.sponsorLimit) break
  }
  return out
}

/** Ready rules point at alkanka.com; when the panel's site address changes, the buttons follow it. */
function onSite(url: string, siteUrl: string) {
  const base = SITE_URL.replace(/\/$/, '')
  const own = siteUrl.replace(/\/$/, '')
  return own !== base && url.startsWith(`${base}/`) ? `${own}${url.slice(base.length)}` : url
}

/**
 * Words that only ask for the address. Anything else ("nasıl onaylıyoruz", "bonusu ne", "çekim yaptım")
 * is a real question, and a login card would be the wrong answer to it.
 */
const ADDRESS_WORDS = new Set([
  'giris', 'girisi', 'girisin', 'girise', 'adres', 'adresi', 'adresin', 'adresine', 'adresler', 'link', 'linki', 'linkin',
  'linke', 'site', 'sitesi', 'siteye', 'guncel', 'yeni', 'son', 'ne', 'nedir', 'neydi', 'nerde', 'nerede', 'nereden',
  'hangisi', 'hani', 'var', 'mi', 'mu', 'misin', 'ver', 'verir', 'verirmisin', 'at', 'atar', 'atarmisin', 'atin', 'atsana',
  'lazim', 'acilmiyor', 'acilmadi', 'girilmiyor', 'girilmedi', 'kapandi', 'kapali', 'abi', 'kanka', 'hocam', 'lutfen', 'pls',
  'arkadaslar', 'bi', 'bir', 'bu', 'su', 'icin', 've', 'de', 'da', 'ki', 'gncl', 'grs',
])
/** Turkish case endings stuck to the name ("Makrobete", "Makrobetin", "Makrobetten"). */
const NAME_SUFFIX = /^(i|e|a|u|in|un|ın|de|da|te|ta|den|dan|ten|tan|le|la|yi|ye|ya|nin|nun|nın|ten)?$/

/**
 * True when the message asks only for this sponsor's address: its name alone, or with words like
 * "giriş", "güncel adres", "link atar mısın". The name may be split ("makro bet") or carry a case ending.
 */
export function asksOnlyForAddress(text: string, name: string): boolean {
  const tokens = words(text).split(' ').filter(Boolean)
  if (!tokens.length || tokens.length > 8) return false
  const left: string[] = []
  let found = false
  for (let i = 0; i < tokens.length; i++) {
    if (!found) {
      let joined = ''
      let j = i
      while (j < tokens.length && joined.length < name.length) joined += tokens[j++]
      if (joined.startsWith(name) && NAME_SUFFIX.test(joined.slice(name.length))) {
        found = true
        i = j - 1
        continue
      }
    }
    left.push(tokens[i])
  }
  return found && left.every((w) => ADDRESS_WORDS.has(w))
}

/** The sponsor whose name is written in a message that asks only for its address (see `asksOnlyForAddress`). */
async function sponsorByName(cfg: HubConfig['autoReply'], text: string): Promise<{ id: string; entry: SponsorEntry } | null> {
  const all = await listPublicSponsors().catch(() => [])
  const items = new Map((cfg.sponsorItems ?? []).map((i) => [i.id, i]))
  for (const s of all) {
    const id = String(s.id)
    const item = items.get(id)
    if (item && !item.enabled) continue
    const name = words(s.name ?? '').replace(/\s+/g, '')
    if (name.length < 3) continue
    if (!asksOnlyForAddress(text, name)) continue
    return {
      id,
      entry: {
        label: item?.label || `${s.name} giriş`,
        url: item?.url || `${SITE_URL}/git/${encodeURIComponent(id)}`,
        photo: item?.photo ? absolute(item.photo) : absolute(s.logoUrl),
        caption: item?.caption || `${s.name} güncel giriş adresi aşağıdaki butonda.`,
        style: item?.style ?? 'primary',
        emoji: item?.emoji,
      },
    }
  }
  return null
}

function sponsorTail(cfg: HubConfig['autoReply'], siteUrl: string): TgButton[][] {
  const all = cfg.sponsorAll ?? { enabled: true, text: 'Tüm sponsorlar' }
  const rows: TgButton[][] = all.enabled ? [[{ text: all.text || 'Tüm sponsorlar', url: `${siteUrl.replace(/\/$/, '')}/sponsorlar` }]] : []
  return [...rows, ...postRows(cfg.sponsorExtra ?? [])]
}

async function sendCard(token: string, chatId: string, e: SponsorEntry, reply?: Record<string, unknown>) {
  const markup = { inline_keyboard: postRows([{ text: e.label, url: e.url, style: e.style, emoji: e.emoji }]) }
  const common = { chat_id: chatId, reply_parameters: reply, reply_markup: markup, disable_notification: true }
  if (e.photo) {
    const sent = await callBot<{ message_id: number }>(token, 'sendPhoto', { ...common, photo: e.photo, caption: e.caption.slice(0, 1024) }).catch(() => null)
    if (sent) return sent
  }
  // A picture Telegram cannot fetch must not swallow the sponsor: the card goes out as text.
  return callBot<{ message_id: number }>(token, 'sendMessage', { ...common, text: e.caption || e.label, link_preview_options: { is_disabled: true } }).catch(() => null)
}

/** Panel buttons keep their colour, premium emoji and "next to the previous one" placement, at most three a row. */
function postRows(buttons: PostButton[]): TgButton[][] {
  const out: TgButton[][] = []
  for (const b of buttons) {
    if (!b.text?.trim() || !b.url?.trim()) continue
    const btn: TgButton = { text: b.text, url: b.url }
    if (b.style) btn.style = b.style
    if (b.emoji) btn.icon_custom_emoji_id = b.emoji
    const last = out[out.length - 1]
    if (b.beside && last && last.length < MAX_PER_ROW) last.push(btn)
    else out.push([btn])
  }
  return out
}

/** The greeting for a member who has just been let in (after verification, when that is switched on). */
export async function greet(hub: HubConfig, token: string, chatId: number | string, name: string) {
  const w = hub.autoReply?.welcome
  if (!w?.enabled || !w.text.trim()) return
  await ensureTable()
  if (!(await claimSlot(String(chatId), 'welcome', WELCOME_GAP_SECONDS))) return
  const sent = await callBot<{ message_id: number }>(token, 'sendMessage', {
    chat_id: chatId,
    text: w.text.replaceAll('{isim}', name).slice(0, 4000),
    reply_markup: w.buttons.length ? { inline_keyboard: pairs(w.buttons) } : undefined,
    link_preview_options: { is_disabled: true },
    disable_notification: true,
  }).catch(() => null)
  if (sent && w.deleteMinutes > 0) await deleteLater(String(chatId), sent.message_id, w.deleteMinutes)
}
