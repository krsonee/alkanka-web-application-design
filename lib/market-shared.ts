import type { MarketProduct } from '@/lib/market'
import { stockLevel } from '@/lib/market-stock'

export type DeliveryMode = 'auto' | 'manual'
export type RewardKind = 'none' | 'cark' | 'zar' | 'sandik' | 'kalkan' | 'kc'
export type RewardDef = { id: Exclude<RewardKind, 'none'>; label: string; unit: string; max: number }

/** What the site can put on an account by itself. Anything else is handed over by a staff member. */
export const REWARD_KINDS: RewardDef[] = [
  { id: 'cark', label: 'Çark hakkı', unit: 'çark hakkı', max: 100 },
  { id: 'zar', label: 'Zar hakkı', unit: 'zar hakkı', max: 100 },
  { id: 'sandik', label: 'Sandık hakkı', unit: 'sandık hakkı', max: 100 },
  { id: 'kalkan', label: 'Seri kalkanı', unit: 'seri kalkanı', max: 10 },
  { id: 'kc', label: 'Kanka Coin', unit: 'KC', max: 10_000_000 },
]

export const rewardDef = (kind: unknown): RewardDef | null => REWARD_KINDS.find((r) => r.id === kind) ?? null

export function rewardText(kind: unknown, amount: number) {
  const def = rewardDef(kind)
  return def && amount > 0 ? `+${amount.toLocaleString('tr-TR')} ${def.unit}` : ''
}

type Delivery = Pick<MarketProduct, 'deliveryMode' | 'rewardKind' | 'rewardAmount'>

export const isAuto = (p: Delivery) => p.deliveryMode === 'auto' && rewardText(p.rewardKind, p.rewardAmount) !== ''

export function deliveryText(p: Delivery) {
  return isAuto(p) ? `Otomatik: ${rewardText(p.rewardKind, p.rewardAmount)}` : 'Elle teslim'
}

export type ProductFilter = {
  q: string
  kind: 'hepsi' | 'sponsor' | 'alkanka'
  stock: 'hepsi' | 'azalan' | 'biten' | 'gizli'
  delivery: 'hepsi' | DeliveryMode
}

export const NO_FILTER: ProductFilter = { q: '', kind: 'hepsi', stock: 'hepsi', delivery: 'hepsi' }

export const isFiltering = (f: ProductFilter) => f.q.trim() !== '' || f.kind !== 'hepsi' || f.stock !== 'hepsi' || f.delivery !== 'hepsi'

const fold = (text: string) => text.toLocaleLowerCase('tr-TR')

export function filterProducts<T extends MarketProduct>(items: T[], f: ProductFilter): T[] {
  const q = fold(f.q.trim())
  return items.filter((p) => {
    if (f.kind !== 'hepsi' && p.kind !== f.kind) return false
    if (f.delivery !== 'hepsi' && (isAuto(p) ? 'auto' : 'manual') !== f.delivery) return false
    if (f.stock === 'gizli' && p.active) return false
    // Hidden products are not on sale, so their stock is nobody's problem.
    if (f.stock === 'azalan' && !(p.active && stockLevel(p.stock, p.total) === 'low')) return false
    if (f.stock === 'biten' && !(p.active && stockLevel(p.stock, p.total) === 'out')) return false
    if (!q) return true
    return [p.name, p.sponsorName ?? '', p.type, p.id].some((text) => fold(text).includes(q))
  })
}

export type RequestFilter = 'beklemede' | 'sonuc' | 'hepsi'

export function filterRequests<T extends { status: string; itemName: string; userName: string; siteUsername: string | null; sponsorName: string | null }>(
  items: T[],
  status: RequestFilter,
  search: string,
): T[] {
  const q = fold(search.trim())
  return items.filter((r) => {
    if (status === 'beklemede' && r.status !== 'beklemede') return false
    if (status === 'sonuc' && r.status === 'beklemede') return false
    if (!q) return true
    return [r.itemName, r.userName, r.siteUsername ?? '', r.sponsorName ?? ''].some((text) => fold(text).includes(q))
  })
}
