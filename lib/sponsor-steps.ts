import 'server-only'
import { rows, sql } from '@/lib/db'

export type SponsorAccountStep = 'none' | 'pending' | 'approved'
export type SponsorTransferStep = 'none' | 'open' | 'moved' | 'off'

export type SponsorSteps = {
  account: SponsorAccountStep
  username: string | null
  transfer: SponsorTransferStep
  ready: boolean
}

const missingTable = (error: unknown) => {
  const e = error as { code?: string; cause?: { code?: string } }
  return (e?.code ?? e?.cause?.code) === '42P01'
}

/**
 * Where a member stands with one sponsor before a cash tournament or a sponsor reward: the account at that
 * sponsor must be linked and approved, and the account must have been moved under Alkanka's affiliate
 * (an "affiliate taşıma" request the staff marked "Taşındı"). When the transfer feature is switched off in
 * the panel nobody can file one, so that step is not asked.
 */
export async function sponsorSteps(userId: string, slug: string, name: string): Promise<SponsorSteps> {
  const [acc] = await rows<{ username: string; status: string }>(
    sql`SELECT username, status FROM sponsor_accounts WHERE user_id = ${userId} AND site_id = ${slug} AND status <> 'rejected' LIMIT 1`,
  ).catch((e) => {
    if (missingTable(e)) return []
    throw e
  })
  const account: SponsorAccountStep = !acc ? 'none' : acc.status === 'approved' ? 'approved' : 'pending'

  const { getTransferSettings } = await import('@/lib/aff-transfer')
  const settings = await getTransferSettings()
  let transfer: SponsorTransferStep = 'off'
  if (settings.enabled) {
    const found = await rows<{ status: string }>(
      sql`SELECT status FROM aff_transfers WHERE user_id = ${userId} AND lower(sponsor) = lower(${name})
        AND status IN ('new','sent','moved') ORDER BY (status = 'moved') DESC, id DESC LIMIT 1`,
    ).catch((e) => {
      if (missingTable(e)) return []
      throw e
    })
    transfer = !found[0] ? 'none' : found[0].status === 'moved' ? 'moved' : 'open'
  }
  return {
    account,
    username: acc ? String(acc.username) : null,
    transfer,
    ready: account === 'approved' && (transfer === 'moved' || transfer === 'off'),
  }
}

/** The single next thing the member has to do, in order: link the account first, then move the affiliate. */
export function sponsorStepMessage(s: SponsorSteps, name: string, purpose: string): string | null {
  if (s.ready) return null
  const transferLeft = s.transfer === 'none' || s.transfer === 'open'
  const both = s.account === 'none' && transferLeft ? ` (2 adım: önce hesabını bağla, sonra affiliate taşı)` : ''
  if (s.account === 'none') {
    return `${purpose} için önce ${name} hesabını Alkanka hesabına bağlamalısın${both}. Profil → Hesaplar bölümünden ${name} kullanıcı adını ekle.`
  }
  if (s.account === 'pending') {
    return `${name} hesabın onay bekliyor. Ekip onayladıktan sonra ${purpose.toLocaleLowerCase('tr')} yapabilirsin.`
  }
  if (s.transfer === 'none') {
    return `${purpose} için ${name} hesabını Alkanka affiliate hesabına taşıman gerekiyor. Sol alttaki "İlk yardım" düğmesinden ya da destek botunda "Affiliate taşıma" ile talep oluştur.`
  }
  if (s.transfer === 'open') {
    return `${name} affiliate taşıma talebin işlemde. Ekip "Taşındı" olarak onayladıktan sonra ${purpose.toLocaleLowerCase('tr')} yapabilirsin.`
  }
  return null
}

/** Throws the member-facing step when this sponsor is not ready yet; returns the steps when it is. */
export async function assertSponsorReady(userId: string, slug: string, name: string, purpose: string) {
  const s = await sponsorSteps(userId, slug, name)
  const msg = sponsorStepMessage(s, name, purpose)
  if (msg) throw new Error(msg)
  return s
}
