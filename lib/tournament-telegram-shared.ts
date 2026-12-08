export const ANNOUNCE_KINDS = [
  { value: 'acildi', label: 'Turnuva açıldı, katıl', hint: 'Başlangıç, katılım ücreti, ödül ve kalan yer. Buton: Turnuvaya katıl.' },
  { value: 'hatirlat', label: 'Kayıtlar kapanıyor', hint: 'Son çağrı. Aynı bilgiler, hatırlatma başlığıyla.' },
  { value: 'basladi', label: 'Turnuva başladı', hint: 'Oyuncu sayısı ve ödül. Buton: Turnuvayı aç. DM\'de masası olan oyuncuya "Masana git" de eklenir.' },
  {
    value: 'tur',
    label: 'Yeni tur başladı',
    hint: 'Açık olan son turun adı (çeyrek final, yarı final, final), kalan oyuncular ve eşleşmeler. Çeyrek final, yarı final ve final açılınca ana kanala ve sohbet grubuna kendiliğinden de gider.',
  },
  {
    value: 'bitti',
    label: 'Kazananlar',
    hint: 'Şampiyon ve ödül alan bütün sıralar. Turnuva bitince katılanlara DM ve sohbet grubuna kendiliğinden gider; ana kanala görselle buradan atarsın.',
  },
] as const

export type AnnounceKind = (typeof ANNOUNCE_KINDS)[number]['value']
export const isAnnounceKind = (v: unknown): v is AnnounceKind => ANNOUNCE_KINDS.some((k) => k.value === v)

/** Which announcements fit a tournament in this state. A cancelled one has none. */
export function kindsFor(status: string): AnnounceKind[] {
  if (status === 'kayit') return ['acildi', 'hatirlat']
  if (status === 'basladi') return ['basladi', 'tur']
  if (status === 'bitti') return ['bitti']
  return []
}

/** `dmAll`: every member whose Telegram is linked to the site, entered or not. */
export type AnnounceTargets = { main: boolean; chat: boolean; dm: boolean; dmAll?: boolean }

/** `ok` or the reason it did not go; DM counts how many entrants were reached. */
export type AnnounceResult = { main?: string; chat?: string; dm?: { sent: number; total: number } }

export type AnnounceLog = { kind: AnnounceKind; targets: string; result: AnnounceResult; by: string; at: string }

export const ANNOUNCE_NOTE_MAX = 500
