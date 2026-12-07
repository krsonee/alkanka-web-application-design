import { BUTTON_TEXT_MAX, cleanEmojiId, cleanStyle, type ButtonStyle } from '@/lib/tg-buttons'

/** Buttons the bots add on their own. Their link or action is fixed by the system; the look is set in the panel. */
export const SYSTEM_BUTTONS = [
  { key: 'table_invite', text: 'Oyuna katıl', where: 'Masa daveti', note: 'Telegram grubuna atılan masa davetinin altında. Masaya götürür.' },
  { key: 'captcha', text: 'Ben insanım', where: 'Grup doğrulaması', note: 'Gruba yeni giren üyeye. Basınca yazma izni açılır.' },
  { key: 'password_reset', text: 'Yeni şifre belirle', where: 'Şifre bağlantısı', note: 'Bota /sifre yazan üyeye. Tek kullanımlık şifre sayfasını açar.' },
  { key: 'faq_yes', text: 'Evet, çözüldü', where: 'SSS cevabı', note: 'Botun SSS cevabının altında. Talebi kapatır.' },
  { key: 'faq_no', text: 'Hayır, yetkiliye ilet', where: 'SSS cevabı', note: 'Botun SSS cevabının altında. Destek talebi açar.' },
  { key: 'ticket_claim', text: 'Üstlen', where: 'Destek talebi (ekip)', note: 'Ekibe düşen destek talebinde.' },
  { key: 'ticket_done', text: 'Çözüldü', where: 'Destek talebi (ekip)', note: 'Ekibe düşen destek talebinde.' },
  { key: 'ticket_reject', text: 'Reddet', where: 'Destek talebi (ekip)', note: 'Ekibe düşen destek talebinde.' },
  { key: 'tournament_join', text: 'Turnuvaya katıl', where: 'Turnuva duyurusu', note: 'Panelden gönderilen "Turnuva açıldı" ve "Kayıtlar kapanıyor" duyurularında. Turnuvanın kendi sayfasını açar.' },
  { key: 'tournament_view', text: 'Turnuvayı aç', where: 'Turnuva duyurusu ve DM', note: '"Turnuva başladı" duyurusunda ve katılanlara giden DM\'lerde. Turnuvanın kendi sayfasını açar.' },
  { key: 'tournament_table', text: 'Masana git', where: 'Turnuva DM', note: 'Katılana "maçın hazır" DM\'inde. Oyuncuyu o an oturduğu turnuva masasına götürür.' },
] as const

export type SystemButtonKey = (typeof SYSTEM_BUTTONS)[number]['key']
export type SystemLook = { text: string; style?: ButtonStyle; emoji?: string }
export type SystemLooks = Partial<Record<SystemButtonKey, SystemLook>>

export const SYSTEM_BUTTONS_KEY = 'tg_system_buttons'

const KEYS = new Set<string>(SYSTEM_BUTTONS.map((b) => b.key))

export function cleanLooks(input: unknown): SystemLooks {
  const out: SystemLooks = {}
  if (!input || typeof input !== 'object') return out
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!KEYS.has(key) || !raw || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const look: SystemLook = { text: String(r.text ?? '').trim().slice(0, BUTTON_TEXT_MAX) }
    const style = cleanStyle(r.style)
    const emoji = cleanEmojiId(r.emoji)
    if (style) look.style = style
    if (emoji) look.emoji = emoji
    if (look.text || look.style || look.emoji) out[key as SystemButtonKey] = look
  }
  return out
}

export const defaultText = (key: SystemButtonKey) => SYSTEM_BUTTONS.find((b) => b.key === key)?.text ?? ''

/** The support bot's menu after /start: questions, the general button and how the site and topic buttons look. */
export type SupportMenu = {
  siteQuestion: string
  topicQuestion: string
  generalText: string
  generalStyle?: ButtonStyle
  generalEmoji?: string
  sponsorStyle?: ButtonStyle
  categoryStyle?: ButtonStyle
  sponsorPerRow: number
  categoryPerRow: number
  /** Per-sponsor overrides, keyed by the sponsor's name in the Sponsors list. */
  sponsorButtons?: Record<string, SponsorButton>
  /** Sponsor names in the order the bot lists them; unlisted sponsors follow. */
  sponsorOrder?: string[]
  /** The topic step's buttons; empty means the Support settings' categories. */
  topics?: string[]
  /** Hides the general (non-sponsor) button. */
  generalHidden?: boolean
  /** Look of the affiliate transfer button (shown only while transfers are switched on). */
  affText?: string
  affStyle?: ButtonStyle
  affEmoji?: string
  /** Extra link buttons the team adds under the site step. */
  links?: MenuLink[]
  linkPerRow?: number
}

export type MenuLink = { text: string; url: string; style?: ButtonStyle; emoji?: string }

export const MENU_LINKS_MAX = 20
export const MENU_PER_ROW_MAX = 8
export const DEFAULT_AFF_TEXT = 'Affiliate taşıma (Alkanka güvencesi)'

/** A link the bot can put on a button: web addresses and Telegram links only. */
export function cleanMenuUrl(value: unknown) {
  const url = String(value ?? '').trim().slice(0, 500)
  if (/^tg:\/\/\S+$/i.test(url)) return url
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : ''
  } catch {
    return ''
  }
}

export type SponsorButton = { text?: string; style?: ButtonStyle; emoji?: string; hidden?: boolean }

export const MENU_TOPICS_MAX = 20

export type MenuSponsor = { index: number; name: string; text: string; style?: ButtonStyle; emoji?: string }

/** The sponsor buttons the bot shows, in order; `index` stays the sponsor's place in the Sponsors list. */
export function menuSponsors(menu: SupportMenu, names: string[]): MenuSponsor[] {
  const order = menu.sponsorOrder ?? []
  const rank = (name: string) => {
    const at = order.indexOf(name)
    return at < 0 ? order.length + names.indexOf(name) : at
  }
  return names
    .map((name, index) => ({ name, index }))
    .filter(({ name }) => !menu.sponsorButtons?.[name]?.hidden)
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map(({ name, index }) => {
      const own = menu.sponsorButtons?.[name] ?? {}
      return { index, name, text: own.text || name, style: own.style ?? menu.sponsorStyle, emoji: own.emoji }
    })
}

/** The topic step's buttons; the bot resolves `ct:<i>` against this same list. */
export function menuTopics(menu: SupportMenu, categories: string[]): string[] {
  if (menu.topics?.length) return menu.topics
  return categories.length ? categories : ['Diğer']
}

export const SUPPORT_MENU_KEY = 'tg_support_menu'
export const MENU_QUESTION_MAX = 300

export const DEFAULT_MENU: SupportMenu = {
  siteQuestion: 'Sorunun hangi siteyle ilgili?',
  topicQuestion: 'Konu ne?',
  generalText: 'Alkanka (genel)',
  sponsorPerRow: 1,
  categoryPerRow: 2,
}

const perRow = (value: unknown, fallback: number) => {
  const n = Math.round(Number(value))
  return n >= 1 && n <= MENU_PER_ROW_MAX ? n : fallback
}

export function cleanMenu(input: unknown): SupportMenu {
  const r = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const text = (key: string, max: number, fallback: string) => String(r[key] ?? '').trim().slice(0, max) || fallback
  const menu: SupportMenu = {
    siteQuestion: text('siteQuestion', MENU_QUESTION_MAX, DEFAULT_MENU.siteQuestion),
    topicQuestion: text('topicQuestion', MENU_QUESTION_MAX, DEFAULT_MENU.topicQuestion),
    generalText: text('generalText', BUTTON_TEXT_MAX, DEFAULT_MENU.generalText),
    sponsorPerRow: perRow(r.sponsorPerRow, DEFAULT_MENU.sponsorPerRow),
    categoryPerRow: perRow(r.categoryPerRow, DEFAULT_MENU.categoryPerRow),
  }
  const generalStyle = cleanStyle(r.generalStyle)
  const generalEmoji = cleanEmojiId(r.generalEmoji)
  const sponsorStyle = cleanStyle(r.sponsorStyle)
  const categoryStyle = cleanStyle(r.categoryStyle)
  if (generalStyle) menu.generalStyle = generalStyle
  if (generalEmoji) menu.generalEmoji = generalEmoji
  if (sponsorStyle) menu.sponsorStyle = sponsorStyle
  if (categoryStyle) menu.categoryStyle = categoryStyle
  const own = r.sponsorButtons && typeof r.sponsorButtons === 'object' ? (r.sponsorButtons as Record<string, unknown>) : {}
  const sponsorButtons: Record<string, SponsorButton> = {}
  for (const [name, raw] of Object.entries(own).slice(0, 100)) {
    const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const entry: SponsorButton = {}
    const text = String(b.text ?? '').trim().slice(0, BUTTON_TEXT_MAX)
    const style = cleanStyle(b.style)
    const emoji = cleanEmojiId(b.emoji)
    if (text) entry.text = text
    if (style) entry.style = style
    if (emoji) entry.emoji = emoji
    if (b.hidden === true) entry.hidden = true
    if (Object.keys(entry).length) sponsorButtons[name.slice(0, 120)] = entry
  }
  if (Object.keys(sponsorButtons).length) menu.sponsorButtons = sponsorButtons
  if (Array.isArray(r.sponsorOrder)) {
    const order = [...new Set(r.sponsorOrder.map((n) => String(n).slice(0, 120)).filter(Boolean))].slice(0, 100)
    if (order.length) menu.sponsorOrder = order
  }
  if (Array.isArray(r.topics)) {
    const topics = [...new Set(r.topics.map((t) => String(t).trim().slice(0, BUTTON_TEXT_MAX)).filter(Boolean))].slice(0, MENU_TOPICS_MAX)
    if (topics.length) menu.topics = topics
  }
  if (r.generalHidden === true) menu.generalHidden = true
  const affText = String(r.affText ?? '').trim().slice(0, BUTTON_TEXT_MAX)
  const affStyle = cleanStyle(r.affStyle)
  const affEmoji = cleanEmojiId(r.affEmoji)
  if (affText) menu.affText = affText
  if (affStyle) menu.affStyle = affStyle
  if (affEmoji) menu.affEmoji = affEmoji
  if (Array.isArray(r.links)) {
    const links: MenuLink[] = []
    for (const raw of r.links.slice(0, MENU_LINKS_MAX)) {
      const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      const text = String(b.text ?? '').trim().slice(0, BUTTON_TEXT_MAX)
      const url = cleanMenuUrl(b.url)
      if (!text || !url) continue
      const link: MenuLink = { text, url }
      const style = cleanStyle(b.style)
      const emoji = cleanEmojiId(b.emoji)
      if (style) link.style = style
      if (emoji) link.emoji = emoji
      links.push(link)
    }
    if (links.length) menu.links = links
  }
  const linkPerRow = Math.round(Number(r.linkPerRow))
  if (linkPerRow >= 1 && linkPerRow <= MENU_PER_ROW_MAX && linkPerRow !== 1) menu.linkPerRow = linkPerRow
  return menu
}

/** Splits buttons into rows of `size`. */
export function inRows<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  items.forEach((item, i) => {
    if (i % size === 0) out.push([])
    out[out.length - 1].push(item)
  })
  return out
}
