export const ANNOUNCE_KINDS = [
  { value: 'acildi', label: 'Turnuva açıldı, katıl', hint: 'Başlangıç, katılım ücreti, ödül ve kalan yer. Buton: Turnuvaya katıl.' },
  { value: 'hatirlat', label: 'Kayıtlar kapanıyor', hint: 'Son çağrı. Aynı bilgiler, hatırlatma başlığıyla.' },
  { value: 'basladi', label: 'Turnuva başladı', hint: 'Oyuncu sayısı ve ödül. Buton: Turnuvayı aç. DM\'de masası olan oyuncuya "Masana git" de eklenir.' },
] as const

export type AnnounceKind = (typeof ANNOUNCE_KINDS)[number]['value']
export const isAnnounceKind = (v: unknown): v is AnnounceKind => ANNOUNCE_KINDS.some((k) => k.value === v)

/** `dmAll`: every member whose Telegram is linked to the site, entered or not. */
export type AnnounceTargets = { main: boolean; chat: boolean; dm: boolean; dmAll?: boolean }

/** `ok` or the reason it did not go; DM counts how many entrants were reached. */
export type AnnounceResult = { main?: string; chat?: string; dm?: { sent: number; total: number } }

export type AnnounceLog = { kind: AnnounceKind; targets: string; result: AnnounceResult; by: string; at: string }

export const ANNOUNCE_NOTE_MAX = 500
