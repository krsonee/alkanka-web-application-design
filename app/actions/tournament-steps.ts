'use server'

import { getMember } from '@/lib/member'
import type { SponsorAccountStep, SponsorTransferStep } from '@/lib/sponsor-steps'

export type JoinSteps = {
  adult: boolean
  account: SponsorAccountStep
  username: string | null
  transfer: SponsorTransferStep
  ready: boolean
}

/** Where the signed-in member stands with one sponsor before joining its tournament; only reads their own rows. */
export async function sponsorJoinSteps(slug: string, name: string): Promise<JoinSteps | null> {
  const member = await getMember()
  if (!member) return null
  const cleanSlug = String(slug ?? '').slice(0, 120)
  const cleanName = String(name ?? '').slice(0, 120)
  const [{ getSponsorAccess }, { sponsorSteps }] = await Promise.all([import('@/lib/sponsor-access'), import('@/lib/sponsor-steps')])
  const [access, steps] = await Promise.all([getSponsorAccess(member), sponsorSteps(member.id, cleanSlug, cleanName)])
  const adult = access.state === 'open'
  return { adult, account: steps.account, username: steps.username, transfer: steps.transfer, ready: adult && steps.ready }
}
