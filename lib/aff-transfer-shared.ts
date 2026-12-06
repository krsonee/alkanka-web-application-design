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

export type TransferSettings = {
  enabled: boolean
  intro: string
  gifts: Record<string, number>
}

export const DEFAULT_TRANSFER_SETTINGS: TransferSettings = {
  enabled: false,
  intro: 'Sponsor sitedeki hesabını Alkanka güvencesine taşı: sorun yaşarsan ekibimiz senin adına sponsorla görüşür.',
  gifts: {},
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
  return {
    enabled: r.enabled === true,
    intro: typeof r.intro === 'string' && r.intro.trim() ? r.intro.trim().slice(0, 600) : DEFAULT_TRANSFER_SETTINGS.intro,
    gifts,
  }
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
