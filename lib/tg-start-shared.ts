import { DM_CAPTION_MAX, type StartMessage } from '@/lib/tg-hub-shared'
import { MAX_POST_BUTTONS, buttonError, cleanButtons } from '@/lib/tg-buttons'
import { MEDIA_PATH, mediaKindOf } from '@/lib/tg-posts-shared'

export const START_TEXT_MAX = 2000
export const START_BUTTON_MAX = MAX_POST_BUTTONS

export const EMPTY_START: StartMessage = { enabled: false, text: '', photoPath: null, buttons: [] }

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
  const problem = buttonError(raw.buttons)
  if (problem) throw new Error(`${botName}: ${problem}.`)
  const buttons = cleanButtons(raw.buttons)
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
