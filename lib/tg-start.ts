import 'server-only'
import { botToken, callBot, callBotUpload } from '@/lib/telegram-mirror'
import { readPhoto } from '@/lib/tg-broadcast'
import { buttonMarkup } from '@/lib/tg-buttons'
import type { HubConfig, StartMessage } from '@/lib/tg-hub-shared'

/** A bare /start: links with a code after /start belong to account linking and keep their own flow. */
export const PLAIN_START = /^\/start(@\w+)?$/i

export function startOf(hub: HubConfig, botId: number): StartMessage | null {
  const s = hub.starts?.[String(botId)]
  return s?.enabled && (s.text.trim() || s.photoPath) ? s : null
}

export async function sendStartMessage(botId: number, chatId: number, s: StartMessage) {
  const token = await botToken(botId)
  const { reply_markup } = buttonMarkup(s.buttons) as { reply_markup?: { inline_keyboard: unknown[][] } }
  if (s.photoPath) {
    const photo = await readPhoto(s.photoPath)
    await callBotUpload(token, 'sendPhoto', { chat_id: chatId, ...(s.text ? { caption: s.text } : {}), reply_markup }, { photo })
    return
  }
  await callBot(token, 'sendMessage', { chat_id: chatId, text: s.text, reply_markup, link_preview_options: { is_disabled: true } })
}
