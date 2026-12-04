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
  return n >= 1 && n <= 3 ? n : fallback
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
