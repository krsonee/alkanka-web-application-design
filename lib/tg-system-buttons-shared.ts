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
