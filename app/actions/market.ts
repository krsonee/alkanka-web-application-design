'use server'

import { revalidatePath } from 'next/cache'
import { getBalance, getMember } from '@/lib/member'
import { myBought, myRequests, requestProduct, type Delivered, type MarketRequest } from '@/lib/market'
import { hitRateLimit, RATE_LIMIT_MESSAGE } from '@/lib/rate-limit'

type Result = { ok: true; balance: number; message: string; auto: boolean } | { ok: false; error: string }

const PLAY_NAMES = { cark: 'çark', zar: 'zar', sandik: 'sandık' }

function deliveredMessage(delivered: Delivered) {
  if (delivered?.kind === 'plays') {
    const name = PLAY_NAMES[delivered.game]
    return `+${delivered.amount} ${name} hakkı hesabına eklendi. Şu an ${delivered.total} ekstra ${name} hakkın var, hemen kullanabilirsin.`
  }
  if (delivered?.kind === 'shield') return `Seri kalkanı hesabına eklendi. Toplam ${delivered.total} kalkanın var.`
  if (delivered?.kind === 'coins') return `+${delivered.amount.toLocaleString('tr-TR')} KC hesabına eklendi.`
  return 'Talebin alındı. Ekibimiz onayladığında hesabına tanımlanacak.'
}

export type MyMarket = { requests: MarketRequest[]; bought: Record<string, number> }

export async function getMyMarket(): Promise<MyMarket> {
  const member = await getMember()
  if (!member) return { requests: [], bought: {} }
  const [requests, bought] = await Promise.all([myRequests(member.id), myBought(member.id)])
  return { requests, bought }
}

export async function requestMarketItem(itemId: string, siteUsername: string | null): Promise<Result> {
  const member = await getMember()
  if (!member) return { ok: false, error: 'Talep için giriş yapmalısın.' }
  if (await hitRateLimit(`market:${member.id}`, 5, 60)) return { ok: false, error: RATE_LIMIT_MESSAGE }
  try {
    const item = await requestProduct(member, String(itemId), siteUsername)
    revalidatePath('/market')
    revalidatePath('/panel')
    return {
      ok: true,
      balance: await getBalance(member.id),
      auto: item.auto,
      message: item.kind === 'sponsor'
        ? `Talebin alındı. Onaylandığında bonus ${item.sponsorName} hesabına eklenecek.`
        : deliveredMessage(item.auto ? item.delivered : null),
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Talep oluşturulamadı.' }
  }
}

export async function getMyMarketRequests(): Promise<MarketRequest[]> {
  const member = await getMember()
  if (!member) return []
  return myRequests(member.id)
}
