import { rows, sql } from '@/lib/db'
import { readFile } from '@/lib/studio'
import { EMOJI_PER_CALL, EMOJI_SET_MAX, isBaseEmoji, packSlug } from '@/lib/studio-emoji-shared'
import { addEmojiPack } from '@/lib/tg-emoji'
import { botToken, callBot, callBotUpload, listBots } from '@/lib/telegram-mirror'

export type PackItem = { staticPath: string; videoPath: string | null; emoji: string }

const OWN_FILE = /^studio\/emoji\/[A-Za-z0-9._\-/]+$/

/** The pack owner: a numeric Telegram ID, or an @name already linked to a member on the site. */
async function ownerId(input: string): Promise<number> {
  const raw = String(input ?? '').trim()
  if (/^\d{5,}$/.test(raw)) return Number(raw)
  const name = raw.replace(/^https?:\/\/(www\.)?t\.me\//i, '').replace(/^@/, '').trim().toLowerCase()
  if (!/^[a-z][a-z0-9_]{3,31}$/.test(name)) throw new Error('Paket sahibi için Telegram kullanıcı adını (@ad) ya da sayı ID yaz.')
  const r = await rows<{ tg_id: string }>(
    sql`SELECT tg_id::text AS tg_id FROM tg_links WHERE lower(ltrim(tg_username, '@')) = ${name} LIMIT 1`,
  ).catch(() => [])
  if (!r[0]) throw new Error(`@${name} sitede bağlı bir hesapta yok. Sayı ID yaz ya da önce sitede Telegram'ı bağla.`)
  return Number(r[0].tg_id)
}

function told(error: unknown) {
  const e = error as { description?: string; message?: string }
  const text = `${e.description ?? ''} ${e.message ?? ''}`
  if (/PEER_ID_INVALID|user not found|bot was blocked|chat not found/i.test(text)) {
    return 'Paket sahibi bu bota hiç yazmamış. Telegram\'da bota bir kez /start yaz, sonra tekrar dene.'
  }
  if (/name is already occupied|STICKERSET_NAME_OCCUPIED/i.test(text)) return 'Bu paket adı dolu. Başka bir kısa ad yaz.'
  if (/STICKERSET_INVALID|sticker set not found/i.test(text)) return 'Bu adla bir paket bulunamadı ya da paket bu bota ait değil.'
  if (/STICKERS_TOO_MUCH|too much stickers/i.test(text)) return `Paket dolu. Bir emoji paketine en fazla ${EMOJI_SET_MAX} emoji girer.`
  if (/STICKER_VIDEO|STICKER_PNG|wrong file|STICKER_FILE_INVALID|dimensions/i.test(text)) return 'Telegram dosyayı kabul etmedi (boyut ya da biçim). Yeniden üretip tekrar dene.'
  return e.message || 'Telegram isteği reddetti.'
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function withRetry<T>(call: () => Promise<T>) {
  try {
    return await call()
  } catch (error) {
    const after = (error as { retryAfter?: number | null }).retryAfter
    if (after && after < 40) {
      await wait(after * 1000 + 300)
      return call()
    }
    throw error
  }
}

async function fileOf(item: PackItem, key: string) {
  const video = Boolean(item.videoPath)
  const data = await readFile(video ? String(item.videoPath) : item.staticPath)
  return {
    sticker: { sticker: `attach://${key}`, format: video ? 'video' : 'static', emoji_list: [item.emoji.trim()] },
    file: { blob: new Blob([new Uint8Array(data)], { type: video ? 'video/webm' : 'image/webp' }), name: `${key}.${video ? 'webm' : 'webp'}` },
  }
}

/**
 * Creates a custom emoji set owned by `owner` through one of our bots, or adds to one the same bot made.
 * `needs_repainting` stays false so Telegram keeps the colours as drawn instead of tinting them to the theme.
 */
export async function publishEmojiPack(input: {
  botId: number
  owner: string
  title: string
  slug: string
  existing: string
  items: PackItem[]
}) {
  const items = input.items.filter((i) => i && typeof i.staticPath === 'string')
  if (!items.length) throw new Error('Yüklenecek emoji yok.')
  if (items.length > EMOJI_SET_MAX) throw new Error(`Bir pakete en fazla ${EMOJI_SET_MAX} emoji girer.`)
  for (const i of items) {
    if (!OWN_FILE.test(i.staticPath) || (i.videoPath && !OWN_FILE.test(i.videoPath))) throw new Error('Dosya adresi geçersiz.')
    if (!isBaseEmoji(i.emoji)) throw new Error(`"${i.emoji}" geçerli bir emoji değil. Her parçaya bir emoji seç (Premium olmayanlar bunu görür).`)
  }
  const bot = (await listBots()).find((b) => b.id === input.botId)
  if (!bot) throw new Error('Bot bulunamadı.')
  const token = await botToken(bot.id)
  if (!token) throw new Error('Botun anahtarı okunamadı.')
  const user = await ownerId(input.owner)
  const suffix = `_by_${bot.username}`.toLowerCase()

  try {
    let name: string
    let rest = items
    if (input.existing.trim()) {
      name = input.existing.trim().replace(/^https?:\/\/(www\.)?t\.me\/addemoji\//i, '').replace(/\/$/, '')
      if (!name.toLowerCase().endsWith(suffix)) throw new Error(`Bu paket @${bot.username} ile açılmamış. Bir bot sadece kendi açtığı pakete ekleyebilir.`)
    } else {
      const base = packSlug(input.slug || input.title)
      if (!base) throw new Error('Paket için kısa ad yaz (latin harf, rakam).')
      name = `${base}${suffix}`.slice(0, 64)
      const title = input.title.trim().slice(0, 64)
      if (!title) throw new Error('Paket başlığı boş olamaz.')
      const first = items.slice(0, EMOJI_PER_CALL)
      const parts = await Promise.all(first.map((item, i) => fileOf(item, `f${i}`)))
      await withRetry(() =>
        callBotUpload(
          token,
          'createNewStickerSet',
          { user_id: user, name, title, sticker_type: 'custom_emoji', needs_repainting: false, stickers: parts.map((p) => p.sticker) },
          Object.fromEntries(parts.map((p, i) => [`f${i}`, p.file])),
        ),
      )
      rest = items.slice(EMOJI_PER_CALL)
    }
    for (const item of rest) {
      const part = await fileOf(item, 'f0')
      await withRetry(() => callBotUpload(token, 'addStickerToSet', { user_id: user, name, sticker: part.sticker }, { f0: part.file }))
    }
    const set = await callBot<{ stickers: unknown[] }>(token, 'getStickerSet', { name }).catch(() => null)
    const usable = await addEmojiPack(name).then(() => true).catch(() => false)
    return { name, link: `https://t.me/addemoji/${name}`, total: set?.stickers.length ?? null, added: items.length, usable }
  } catch (error) {
    throw new Error(told(error))
  }
}
