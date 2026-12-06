'use server'

import { getMember } from '@/lib/member'
import { TRANSFER_START } from '@/lib/aff-transfer-shared'

export type TransferOptions = { enabled: boolean; intro: string; sponsors: string[]; member: boolean; botLink: string | null }

export async function transferOptions(): Promise<TransferOptions> {
  const t = await import('@/lib/aff-transfer')
  const [settings, member, bot] = await Promise.all([t.getTransferSettings(), getMember(), t.supportBotUsername()])
  if (!settings.enabled || !bot) return { enabled: false, intro: settings.intro, sponsors: [], member: Boolean(member), botLink: null }
  return { enabled: true, intro: settings.intro, sponsors: await t.transferSponsors(), member: Boolean(member), botLink: `https://t.me/${bot}?start=${TRANSFER_START}` }
}

export async function startTransfer(sponsor: string, username: string): Promise<{ ok: true; link: string } | { ok: false; message: string }> {
  const member = await getMember()
  if (!member) return { ok: false, message: 'Talep göndermek için giriş yap.' }
  const t = await import('@/lib/aff-transfer')
  const bot = await t.supportBotUsername()
  if (!bot) return { ok: false, message: 'Destek botu şu an kapalı. Biraz sonra tekrar dene.' }
  try {
    const m = member as unknown as { id: string; name?: string; username?: string }
    const draft = await t.createTransferDraft({ id: m.id, name: m.name ?? m.username ?? 'Üye' }, sponsor, username)
    return { ok: true, link: `https://t.me/${bot}?start=aff_${draft.code}` }
  } catch (e) {
    if (e instanceof t.TransferError) return { ok: false, message: e.message }
    console.error('[aff-transfer] draft failed', e)
    return { ok: false, message: 'Talep hazırlanamadı, tekrar dene.' }
  }
}
