/** Rules shared by the Studio emoji pack screen and its server route. */

export type EmojiLayout = 'strip' | 'single'
export type EmojiHalo = 'auto' | 'dark' | 'light' | 'both' | 'none'
export type EmojiMotion = 'none' | 'shine' | 'pulse' | 'wave' | 'bounce'

export const EMOJI_LAYOUTS: { id: EmojiLayout; label: string; hint: string }[] = [
  { id: 'strip', label: 'Yazıyı parçalara böl', hint: 'Tek görsel (logo ya da yazı) yan yana dizilen parçalara bölünür. "Makrobet KAZANDIRIR!" gibi.' },
  { id: 'single', label: 'Her görsel bir emoji', hint: 'Yüklenen her görsel tek emoji olur. Maskot yüzü, ikon gibi.' },
]

export const EMOJI_HALOS: { id: EmojiHalo; label: string; hint: string }[] = [
  { id: 'auto', label: 'Otomatik', hint: 'İki temada ölçülür, hangisinde kayboluyorsa oraya ince halka eklenir.' },
  { id: 'dark', label: 'Koyu halka', hint: 'Açık renkli ya da beyaz yazı beyaz temada da görünür.' },
  { id: 'light', label: 'Açık halka', hint: 'Koyu renkli yazı karanlık temada da görünür.' },
  { id: 'both', label: 'Çift halka', hint: 'İçte açık, dışta koyu ince halka. İki temada da kesin görünür.' },
  { id: 'none', label: 'Halka yok', hint: 'Görsel olduğu gibi kalır.' },
]

export const EMOJI_MOTIONS: { id: EmojiMotion; label: string; hint: string }[] = [
  { id: 'none', label: 'Hareketsiz', hint: 'WEBP, 100x100.' },
  { id: 'shine', label: 'Parıltı', hint: 'Bütün yazının üstünden tek parça ışık geçer.' },
  { id: 'wave', label: 'Dalga', hint: 'Parçalar sırayla yukarı aşağı oynar.' },
  { id: 'bounce', label: 'Zıplama', hint: 'Parçalar birlikte hafifçe zıplar.' },
  { id: 'pulse', label: 'Nabız', hint: 'Parçalar hafifçe büyüyüp küçülür.' },
]

/** Telegram's custom emoji rules: 100x100, static WEBP/PNG or VP9 WEBM up to 3 s. */
export const EMOJI_SIDE = 100
export const EMOJI_MAX_BYTES = 64 * 1024
export const EMOJI_VIDEO_SECONDS = 2
/** createNewStickerSet takes at most 50 items; a custom emoji set holds at most 200. */
export const EMOJI_PER_CALL = 50
export const EMOJI_SET_MAX = 200
export const EMOJI_MAX_TILES = 40
export const EMOJI_MAX_FILES = 24
export const EMOJI_MAX_UPLOAD = 4 * 1024 * 1024

/** Below this share of visible outline a piece is counted as lost on that theme. */
export const LEGIBLE_SCORE = 0.6

/** Telegram's default chat backgrounds, used for measuring and the side-by-side preview. */
export const TG_THEMES = {
  light: { label: 'Beyaz tema', bg: '#ffffff', bubble: '#effdde', text: '#000000' },
  dark: { label: 'Karanlık tema', bg: '#0e1621', bubble: '#182533', text: '#ffffff' },
} as const

export type EmojiTile = {
  index: number
  emoji: string
  staticPath: string
  videoPath: string | null
  staticPreview: string
  videoPreview: string | null
  staticKb: number
  videoKb: number | null
  score: { light: number; dark: number }
}

export type EmojiBuild = {
  tiles: EmojiTile[]
  halo: EmojiHalo
  before: { light: number; dark: number }
  notes: string[]
}

const EMOJI_CHAR = /^\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*$/u

/** Telegram needs a real emoji behind each custom emoji; it is what shows for users without Premium. */
export const isBaseEmoji = (value: string) => EMOJI_CHAR.test(value.trim())

/** Pack short names: latin letters, digits and underscore, starting with a letter. */
export function packSlug(input: string) {
  const folded = input
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_0-9]+|_+$/g, '')
  return folded.slice(0, 32)
}

export const scoreLabel = (score: number) => (score >= LEGIBLE_SCORE ? 'Görünüyor' : 'Kayboluyor')
