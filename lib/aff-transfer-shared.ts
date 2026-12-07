import { BUTTON_TEXT_MAX, cleanEmojiId, cleanStyle, type ButtonStyle } from '@/lib/tg-buttons'
/** Affiliate transfer: a member asks a sponsor site to move their account under Alkanka's affiliate. */

export type TransferStatus = 'draft' | 'new' | 'sent' | 'moved' | 'rejected'

export const TRANSFER_STATUS_TR: Record<TransferStatus, string> = {
  draft: 'Botta onay bekliyor',
  new: 'Yeni talep',
  sent: 'Sponsora iletildi',
  moved: 'Taşındı',
  rejected: 'Reddedildi',
}

export const TRANSFER_PHRASE = 'Affiliate taşımak istiyorum'
export const TRANSFER_CATEGORY = 'Affiliate taşıma'
export const TRANSFER_START = 'tasima'
export const TRANSFER_DRAFT_HOURS = 2
export const MAX_OPEN_TRANSFERS = 3
export const MAX_TRANSFER_GIFT = 100_000

export type TransferButton = { text?: string; style?: ButtonStyle; emoji?: string; hidden?: boolean }

/** Every message the bot sends during the transfer flow. {sponsor}, {kullanici}, {no} are filled in. */
export const TRANSFER_TEXTS = [
  { key: 'title', label: 'Başlık (kalın yazılır)', text: 'Affiliate taşıma', max: 80 },
  { key: 'ask', label: 'Sponsor sorusu (sponsor düğmelerinin üstünde)', text: 'Hangi sponsor sitedeki hesabını taşımak istiyorsun?', max: 300 },
  { key: 'askUser', label: 'Sponsor seçilince giden mesaj', text: 'Sponsor site: {sponsor}\n\nŞimdi {sponsor} sitesindeki kullanıcı adını yaz. Sadece kullanıcı adı yeterli; şifreni ya da e-postanı asla yazma.', max: 600 },
  { key: 'badUser', label: 'Kullanıcı adı hatalı yazılınca', text: 'Sadece sponsor sitedeki kullanıcı adını yaz (2-40 karakter; harf, rakam, . _ - @). Şifre ya da e-posta yazma.', max: 400 },
  { key: 'sent', label: 'Talep alınınca', text: '{sponsor} için "{kullanici}" kullanıcı adıyla taşıma talebin ekibimize iletildi. Sponsor hesabını taşıyınca sana buradan haber vereceğim.', max: 600 },
  { key: 'cancelled', label: 'Vazgeç düğmesine basılınca', text: 'Tamam, vazgeçildi. Başka bir konu için /destek yaz.', max: 300 },
  { key: 'closed', label: 'Taşıma kapalıyken', text: 'Affiliate taşıma şu an kapalı. Başka bir konu için /destek yaz.', max: 300 },
  { key: 'noSponsor', label: 'Taşınacak sponsor yokken', text: 'Şu an taşıma yapılabilecek sponsor site yok. Başka bir konu için /destek yaz.', max: 300 },
  { key: 'duplicate', label: 'Aynı kullanıcı adıyla açık talep varken', text: 'Bu kullanıcı adı için açık bir taşıma talebi zaten var. Ekibimiz sonuçlandırınca haber verecek.', max: 300 },
  { key: 'limit', label: 'Üç açık talebi varken', text: 'Zaten 3 açık taşıma talebin var. Sonuçlanmalarını bekle.', max: 300 },
  { key: 'expired', label: 'Siteden gelen bağlantının süresi dolunca', text: 'Bu bağlantının süresi dolmuş ya da zaten kullanılmış. Talebi buradan yeniden başlatabilirsin.', max: 300 },
] as const

export type TransferTextKey = (typeof TRANSFER_TEXTS)[number]['key']

export type TransferSettings = {
  enabled: boolean
  intro: string
  gifts: Record<string, number>
  texts: Partial<Record<TransferTextKey, string>>
  /** Sponsor buttons per row in the bot, 1-8. */
  perRow: number
  sponsorStyle?: ButtonStyle
  sponsors: Record<string, TransferButton>
  cancel: TransferButton
}

export const TRANSFER_PER_ROW_MAX = 8
export const DEFAULT_CANCEL_TEXT = 'Vazgeç'

export const DEFAULT_TRANSFER_SETTINGS: TransferSettings = {
  enabled: false,
  intro: 'Sponsor sitedeki hesabını Alkanka güvencesine taşı: sorun yaşarsan ekibimiz senin adına sponsorla görüşür.',
  gifts: {},
  texts: {},
  perRow: 2,
  sponsors: {},
  cancel: {},
}

function cleanButton(raw: unknown): TransferButton {
  const r = (raw && typeof raw === 'object' ? raw : {}) as TransferButton
  const out: TransferButton = {}
  if (typeof r.text === 'string' && r.text.trim()) out.text = r.text.trim().slice(0, BUTTON_TEXT_MAX)
  const style = cleanStyle(r.style)
  if (style) out.style = style
  const emoji = cleanEmojiId(r.emoji)
  if (emoji) out.emoji = emoji
  if (r.hidden === true) out.hidden = true
  return out
}

export function cleanTransferSettings(raw: unknown): TransferSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<TransferSettings>
  const gifts: Record<string, number> = {}
  if (r.gifts && typeof r.gifts === 'object') {
    for (const [name, value] of Object.entries(r.gifts)) {
      const key = String(name).trim().slice(0, 60)
      const n = Math.floor(Number(value))
      if (key && Number.isFinite(n) && n > 0) gifts[key] = Math.min(n, MAX_TRANSFER_GIFT)
    }
  }
  const texts: Partial<Record<TransferTextKey, string>> = {}
  if (r.texts && typeof r.texts === 'object') {
    for (const t of TRANSFER_TEXTS) {
      const v = (r.texts as Record<string, unknown>)[t.key]
      if (typeof v === 'string' && v.trim() && v.trim() !== t.text) texts[t.key] = v.trim().slice(0, t.max)
    }
  }
  const sponsors: Record<string, TransferButton> = {}
  if (r.sponsors && typeof r.sponsors === 'object') {
    for (const [name, value] of Object.entries(r.sponsors)) {
      const key = String(name).trim().slice(0, 60)
      const b = cleanButton(value)
      if (key && Object.keys(b).length) sponsors[key] = b
    }
  }
  const perRow = Math.floor(Number(r.perRow))
  return {
    enabled: r.enabled === true,
    intro: typeof r.intro === 'string' && r.intro.trim() ? r.intro.trim().slice(0, 600) : DEFAULT_TRANSFER_SETTINGS.intro,
    gifts,
    texts,
    perRow: Number.isFinite(perRow) && perRow >= 1 ? Math.min(perRow, TRANSFER_PER_ROW_MAX) : DEFAULT_TRANSFER_SETTINGS.perRow,
    sponsorStyle: cleanStyle(r.sponsorStyle),
    sponsors,
    cancel: cleanButton(r.cancel),
  }
}

/** The message for `key`, with {sponsor}, {kullanici} and {no} filled in. */
export function transferText(s: TransferSettings, key: TransferTextKey, vars: { sponsor?: string; kullanici?: string; no?: number | string } = {}) {
  const base = s.texts[key] ?? TRANSFER_TEXTS.find((t) => t.key === key)?.text ?? ''
  return base
    .replaceAll('{sponsor}', vars.sponsor ?? '')
    .replaceAll('{kullanici}', vars.kullanici ?? '')
    .replaceAll('{no}', vars.no === undefined ? '' : String(vars.no))
}

/** Sponsor usernames: letters, digits and . _ - @, 2-40 characters. */
export function cleanSiteUsername(raw: unknown): string | null {
  const value = String(raw ?? '').trim()
  if (value.length < 2 || value.length > 40) return null
  return /^[\p{L}\p{N}._@-]+$/u.test(value) ? value : null
}

export type TransferRow = {
  id: number
  sponsor: string
  siteUsername: string
  memberName: string | null
  userId: string | null
  tgName: string | null
  tgUsername: string | null
  status: TransferStatus
  ticketId: number | null
  giftKc: number
  staff: string | null
  note: string | null
  createdAt: string
  updatedAt: string
}

export type TransferFilter = 'open' | 'moved' | 'rejected' | 'all'

export type TransferCounts = { open: number; moved: number; rejected: number }

/** What staff paste to the sponsor: one line per member. */
export function sponsorLine(row: Pick<TransferRow, 'sponsor' | 'siteUsername'>) {
  return `${row.sponsor} · kullanıcı adı: ${row.siteUsername} · ${TRANSFER_PHRASE} (Alkanka)`
}
