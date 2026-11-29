import { DM_CAPTION_MAX, type ReplyButton, type StartMessage } from '@/lib/tg-hub-shared'
import { MEDIA_PATH, mediaKindOf } from '@/lib/tg-posts-shared'

export const START_TEXT_MAX = 2000
export const START_BUTTON_MAX = 6

export const EMPTY_START: StartMessage = { enabled: false, text: '', photoPath: null, buttons: [] }

function cleanButtons(input: unknown): ReplyButton[] {
  if (!Array.isArray(input)) return []
  return input
    .map((b) => ({ text: String(b?.text ?? '').trim().slice(0, 40), url: String(b?.url ?? '').trim().slice(0, 500) }))
    .filter((b) => b.text || b.url)
    .slice(0, START_BUTTON_MAX)
}

/** Checks one bot's /start message; throws a message the panel shows as is. */
export function cleanStart(input: unknown, botName: string): StartMessage {
  const raw = (input ?? {}) as Partial<StartMessage>
  const text = String(raw.text ?? '').trim()
  const photoPath = raw.photoPath ? String(raw.photoPath) : null
  if (photoPath && (!MEDIA_PATH.test(photoPath) || photoPath.includes('..') || mediaKindOf(photoPath) !== 'photo')) {
    throw new Error(`${botName}: görsel geçersiz. JPG, PNG ya da WEBP yükle.`)
  }
  const max = photoPath ? DM_CAPTION_MAX : START_TEXT_MAX
  if (text.length > max) {
    throw new Error(photoPath ? `${botName}: görselli mesajda yazı en fazla ${max} karakter olabilir (Telegram sınırı). Şu an ${text.length}.` : `${botName}: mesaj en fazla ${max} karakter olabilir.`)
  }
  const buttons = cleanButtons(raw.buttons)
  buttons.forEach((b, i) => {
    if (!b.text) throw new Error(`${botName}: ${i + 1}. butonun yazısı boş.`)
    if (!/^https:\/\/\S+$/i.test(b.url) && !/^tg:\/\/\S+$/i.test(b.url)) throw new Error(`${botName}: "${b.text}" butonunun linki https:// ile başlamalı.`)
  })
  const enabled = Boolean(raw.enabled)
  if (enabled && !text && !photoPath) throw new Error(`${botName}: mesaj açık ama yazı da görsel de yok.`)
  return { enabled, text, photoPath, buttons }
}

/** Keeps one entry per bot id; bots the panel did not send keep what they had. */
export function cleanStarts(input: unknown, current: Record<string, StartMessage>, names: Record<string, string> = {}): Record<string, StartMessage> {
  const out: Record<string, StartMessage> = { ...current }
  if (!input || typeof input !== 'object') return out
  for (const [id, value] of Object.entries(input as Record<string, unknown>)) {
    if (!/^\d{1,15}$/.test(id)) continue
    out[id] = cleanStart(value, names[id] ?? `Bot ${id}`)
  }
  return out
}
