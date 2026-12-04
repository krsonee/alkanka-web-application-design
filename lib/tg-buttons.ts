/** Telegram's own button colors (Bot API `style`). Empty means the app's default gray. */
export const BUTTON_STYLES = ['primary', 'success', 'danger'] as const
export type ButtonStyle = (typeof BUTTON_STYLES)[number]

export const STYLE_LABEL: Record<ButtonStyle | '', string> = { '': 'Varsayılan', primary: 'Mavi', success: 'Yeşil', danger: 'Kırmızı' }

export type PostButton = {
  text: string
  url: string
  style?: ButtonStyle
  /** Premium (custom) emoji id shown before the label. */
  emoji?: string
  /** Sits next to the button before it instead of starting a new row. */
  beside?: boolean
}

export const MAX_POST_BUTTONS = 12
export const MAX_PER_ROW = 3
export const BUTTON_TEXT_MAX = 40

const BUTTON_URL = /^(?:https?:\/\/|tg:\/\/)\S+$/i
const EMOJI_ID = /^\d{5,25}$/

function toList(input: unknown): unknown[] {
  if (Array.isArray(input)) return input
  if (typeof input !== 'string' || !input.trim()) return []
  try {
    const parsed: unknown = JSON.parse(input)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const field = (item: unknown, key: string) =>
  item && typeof item === 'object' ? String((item as Record<string, unknown>)[key] ?? '').trim() : ''

export const cleanStyle = (value: unknown): ButtonStyle | undefined =>
  BUTTON_STYLES.includes(value as ButtonStyle) ? (value as ButtonStyle) : undefined

/** Accepts a bare id or a pasted `<tg-emoji emoji-id="...">` tag. */
export function cleanEmojiId(value: unknown): string | undefined {
  const raw = String(value ?? '').trim()
  const id = raw.match(/emoji-id="(\d+)"/)?.[1] ?? raw
  return EMOJI_ID.test(id) ? id : undefined
}

/** Keeps only buttons Telegram accepts: a label and an http(s) or tg:// link. */
export function cleanButtons(input: unknown): PostButton[] {
  const out: PostButton[] = []
  for (const item of toList(input)) {
    const text = field(item, 'text').slice(0, BUTTON_TEXT_MAX)
    const url = field(item, 'url').slice(0, 400)
    if (!text || !BUTTON_URL.test(url)) continue
    const b: PostButton = { text, url }
    const style = cleanStyle(field(item, 'style'))
    const emoji = cleanEmojiId(field(item, 'emoji'))
    if (style) b.style = style
    if (emoji) b.emoji = emoji
    if (out.length && item && typeof item === 'object' && (item as Record<string, unknown>).beside === true) b.beside = true
    out.push(b)
    if (out.length >= MAX_POST_BUTTONS) break
  }
  return out
}

/** Why a half-filled row would be dropped, so the form can say it instead of silently losing the button. */
export function buttonError(input: unknown): string | null {
  const list = toList(input)
  if (list.length > MAX_POST_BUTTONS) return `En fazla ${MAX_POST_BUTTONS} buton eklenebilir`
  for (const [i, item] of list.entries()) {
    const text = field(item, 'text')
    const url = field(item, 'url')
    if (!text && !url) continue
    if (!text) return `${i + 1}. butonun yazısı boş`
    if (!BUTTON_URL.test(url)) return `${i + 1}. butonun linki http:// ya da https:// ile başlamalı`
    const emoji = field(item, 'emoji')
    if (emoji && !cleanEmojiId(emoji)) return `${i + 1}. butonun premium emoji numarası geçersiz (sadece rakam)`
  }
  return null
}

/** Groups buttons into rows: a button marked `beside` joins the row above, up to three per row. */
export function buttonLayout<T extends { beside?: boolean }>(buttons: T[]): T[][] {
  const rows: T[][] = []
  for (const b of buttons) {
    const last = rows[rows.length - 1]
    if (b.beside && last && last.length < MAX_PER_ROW) last.push(b)
    else rows.push([b])
  }
  return rows
}

/** Telegram fields for a button's look: color and premium emoji icon. */
export function decor(b: { style?: ButtonStyle; emoji?: string }) {
  return {
    ...(b.style ? { style: b.style } : {}),
    ...(b.emoji ? { icon_custom_emoji_id: b.emoji } : {}),
  }
}

export function buttonMarkup(buttons: PostButton[] = []) {
  if (!buttons.length) return {}
  return { reply_markup: { inline_keyboard: buttonLayout(buttons).map((row) => row.map((b) => ({ text: b.text, url: b.url, ...decor(b) }))) } }
}

type AnyMarkup = { inline_keyboard?: Record<string, unknown>[][] }

export function hasDecor(markup: unknown) {
  const rows = (markup as AnyMarkup | null)?.inline_keyboard
  return Array.isArray(rows) && rows.some((row) => Array.isArray(row) && row.some((b) => b && ('style' in b || 'icon_custom_emoji_id' in b)))
}

/** Same keyboard without color and icon, for a bot Telegram refuses them to. */
export function plainMarkup<T>(markup: T): T {
  const rows = (markup as AnyMarkup | null)?.inline_keyboard
  if (!Array.isArray(rows)) return markup
  return {
    ...(markup as object),
    inline_keyboard: rows.map((row) => row.map(({ style: _s, icon_custom_emoji_id: _i, ...rest }) => rest)),
  } as T
}
