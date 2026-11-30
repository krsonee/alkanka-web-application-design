'use server'

import { cookies, headers } from 'next/headers'
import { hashNetwork, recordOrigin } from '@/lib/growth'
import { revalidatePath } from 'next/cache'
import { getBalance, getMember } from '@/lib/member'
import {
  addAlert,
  addComplaint,
  addReview,
  attachReferral,
  claimReferralRewards,
  removeAlert,
} from '@/lib/community'
import { savePick } from '@/lib/predictions'
import type { Answers } from '@/lib/predictions-shared'

export type ActionResult = { ok: true; message?: string; balance?: number } | { ok: false; error: string }

async function run(fn: (m: { id: string; name: string }) => Promise<string | void>, path?: string): Promise<ActionResult> {
  const member = await getMember()
  if (!member) return { ok: false, error: 'Bu işlem için giriş yapmalısın.' }
  try {
    const message = await fn(member)
    if (path) revalidatePath(path)
    return { ok: true, message: message || undefined }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'İşlem tamamlanamadı.' }
  }
}

/** First address of the forwarded list, reduced to its /24 (IPv6: /64) so extra entries cannot change the network. */
function networkOf(raw: string | null): string | null {
  const first = raw?.split(',')[0]?.trim()
  if (!first) return null
  if (first.includes(':')) return first.toLowerCase().split(':').slice(0, 4).join(':') + '::/64'
  const parts = first.split('.')
  return parts.length === 4 ? `${parts.slice(0, 3).join('.')}.0/24` : first
}

export async function linkReferralAction(): Promise<ActionResult> {
  const store = await cookies()
  const code = store.get('alk_ref')?.value
  const originDone = store.get('alk_org')?.value
  if (!code && originDone) return { ok: true }
  const member = await getMember()
  if (!member) return { ok: true }
  // The cookie only saves a query on ordinary page loads, and the visitor can set it. With an invite code
  // the network is recorded first whatever the cookie says, because the same-network rule reads that record.
  if (code || originDone !== member.id) {
    const h = await headers()
    const ip = networkOf(h.get('x-forwarded-for') ?? h.get('x-real-ip'))
    let isNew: boolean
    try {
      isNew = await recordOrigin(member.id, store.get('alk_src')?.value ?? 'direkt', hashNetwork(ip))
    } catch (error) {
      // Nothing is marked as done and the invite code stays, so the next page load tries again.
      console.error('[growth] kaynak kaydedilemedi', error)
      return { ok: true }
    }
    if (isNew) store.set('alk_new', '1', { maxAge: 60 * 10, path: '/', sameSite: 'lax', secure: true })
    store.set('alk_org', member.id, { maxAge: 60 * 60 * 24 * 365, path: '/', sameSite: 'lax', secure: true, httpOnly: true })
  }
  if (!code) return { ok: true }
  store.delete('alk_ref')
  const linked = await attachReferral(member.id, code).catch(() => false)
  if (!linked) return { ok: true }
  const { getReferralSettings } = await import('@/lib/referral-settings')
  const s = await getReferralSettings()
  const welcome = s.welcome > 0 ? `Hoş geldin bonusu ${s.welcome} KC hesabında. ` : ''
  return { ok: true, message: `${welcome}${s.minGames} oyun oyna, ikiniz de ekstra KC kazanın.` }
}

export async function claimReferralAction(): Promise<ActionResult> {
  const member = await getMember()
  if (!member) return { ok: false, error: 'Giriş yapmalısın.' }
  const { hitRateLimit, RATE_LIMIT_MESSAGE } = await import('@/lib/rate-limit')
  if (await hitRateLimit(`refclaim:${member.id}`, 5, 60)) return { ok: false, error: RATE_LIMIT_MESSAGE }
  const r = await claimReferralRewards(member.id)
  revalidatePath('/profil')
  if (r.blocked) return { ok: false, error: 'Hesabın incelemede. Davet ödülleri onaydan sonra açılır.' }
  if (!r.count) return { ok: false, error: 'Henüz ödül hak eden davet yok.' }
  return { ok: true, message: `${r.count} davet için ${r.total} KC hesabına eklendi.`, balance: await getBalance(member.id) }
}

export async function addReviewAction(siteId: string, rating: number, body: string) {
  return run(async (m) => {
    await addReview(m, siteId, rating, body)
    return 'Yorumun alındı, moderasyon sonrası yayınlanacak.'
  }, '/guven')
}

export async function addComplaintAction(siteId: string, title: string, body: string) {
  return run(async (m) => {
    await addComplaint(m, siteId, title, body)
    return 'Şikâyetin kaydedildi. Durumunu profilinden takip edebilirsin.'
  }, '/guven')
}

export async function toggleHelpfulAction(reviewId: number): Promise<{ ok: true; voted: boolean; count: number } | { ok: false; error: string }> {
  const member = await getMember()
  if (!member) return { ok: false, error: 'Oy vermek için giriş yapmalısın.' }
  const { hitRateLimit, RATE_LIMIT_MESSAGE } = await import('@/lib/rate-limit')
  if (await hitRateLimit(`helpful:${member.id}`, 30, 60)) return { ok: false, error: RATE_LIMIT_MESSAGE }
  try {
    const { toggleHelpful } = await import('@/lib/trust-extra')
    const r = await toggleHelpful(member.id, Number(reviewId))
    return { ok: true, ...r }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Oy kaydedilemedi.' }
  }
}

export async function sponsorVoteAction(siteId: string) {
  return run(async (m) => {
    const { castSponsorVote } = await import('@/lib/trust-extra')
    await castSponsorVote(m.id, String(siteId))
    return 'Oyun kaydedildi. Ay bitene kadar fikrini değiştirebilirsin.'
  }, '/guven')
}

export async function addAlertAction(keyword: string) {
  return run((m) => addAlert(m.id, keyword), '/profil')
}

export async function removeAlertAction(keyword: string) {
  return run((m) => removeAlert(m.id, keyword), '/profil')
}

export async function savePickAction(matchId: number, answers: Answers) {
  return run(async (m) => {
    await savePick(m, Number(matchId), answers)
    return 'Tahminin kaydedildi.'
  }, '/tahminler')
}

/** Sponsor events follow the rule of every sponsor page: the age question has to be answered first. */
async function sponsorGate() {
  const { getSponsorAccess } = await import('@/lib/sponsor-access')
  if ((await getSponsorAccess()).state !== 'open') throw new Error('Sponsor etkinliğine katılmak için önce sponsorlar sayfasında 18 yaş onayını ver.')
}

/** Alkanka events: the member joins the match; a joining fee, when there is one, leaves the wallet with the entry. */
export async function joinGoalMatchAction(matchId: number): Promise<ActionResult> {
  const result = await run(async (m) => {
    const { joinGoalMatch } = await import('@/lib/goal-rewards')
    const { fee } = await joinGoalMatch(m, Number(matchId))
    return fee > 0 ? `Maça katıldın, ${fee.toLocaleString('tr-TR')} KC katılım ücreti bakiyenden düştü.` : 'Maça katıldın. Şartı maç günü tamamlamayı unutma.'
  }, '/tahminler')
  if (!result.ok) return result
  const member = await getMember()
  return member ? { ...result, balance: await getBalance(member.id).catch(() => undefined) } : result
}

/** Sponsor events: the member hands in the coupon number of the bet placed at the sponsor. */
export async function submitGoalCouponAction(matchId: number, coupon: string) {
  return run(async (m) => {
    await sponsorGate()
    const { submitGoalCoupon } = await import('@/lib/goal-rewards')
    const outcome = await submitGoalCoupon(m, Number(matchId), coupon)
    return outcome === 'updated' ? 'Kupon numaran güncellendi.' : 'Talebin alındı. Kuponun kontrol edilince sonucu burada görürsün.'
  }, '/tahminler')
}

/** Links the member's account at a sponsor, from the event that asks for it. */
export async function linkGoalAccountAction(siteSlug: string, username: string) {
  return run(async (m) => {
    await sponsorGate()
    const { linkSponsorAccount } = await import('@/lib/growth')
    await linkSponsorAccount(m.id, String(siteSlug), String(username))
    return 'Hesabın bağlandı. Artık kupon numaranı girebilirsin.'
  }, '/tahminler')
}

export async function claimAwardAction(awardId: number, siteUsername: string) {
  return run(async (m) => {
    const { claimAward } = await import('@/lib/prediction-awards')
    await claimAward(m.id, Number(awardId), siteUsername)
    return 'Kullanıcı adın kaydedildi. Ödülün teslim edilince mesajla haber vereceğiz.'
  }, '/tahminler')
}
