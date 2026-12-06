'use server'

import { getPanelSession } from '@/lib/admin-auth'
import { telegramAccess } from '@/lib/panel-modules'
import type { TransferCounts, TransferFilter, TransferRow, TransferSettings } from '@/lib/aff-transfer-shared'

type Result = { ok: boolean; message: string }

async function staff(): Promise<{ name: string; owner: boolean } | null> {
  const session = await getPanelSession()
  if (!session || !telegramAccess(session).mod) return null
  const s = session as unknown as { username?: string; name?: string; isOwner: boolean }
  return { name: `Panel · ${s.username ?? s.name ?? 'yetkili'}`, owner: s.isOwner }
}

export type TransferBoard = { rows: TransferRow[]; counts: TransferCounts; settings: TransferSettings; sponsors: string[] }

export async function transferBoardAction(filter: TransferFilter, q: string): Promise<TransferBoard | null> {
  if (!(await staff())) return null
  const t = await import('@/lib/aff-transfer')
  const f: TransferFilter = ['open', 'moved', 'rejected', 'all'].includes(filter) ? filter : 'open'
  const [rows, counts, settings, sponsors] = await Promise.all([t.listTransfers(f, String(q ?? '')), t.transferCounts(), t.getTransferSettings(), t.transferSponsors()])
  return { rows, counts, settings, sponsors }
}

export async function transferStatusAction(id: number, status: 'sent' | 'moved' | 'rejected', note: string): Promise<Result> {
  const who = await staff()
  if (!who) return { ok: false, message: 'Bu işlem için Telegram moderasyon yetkisi gerekiyor.' }
  if (!['sent', 'moved', 'rejected'].includes(status)) return { ok: false, message: 'Geçersiz durum.' }
  if (status === 'rejected' && String(note ?? '').trim().length < 3) return { ok: false, message: 'Red nedenini yaz; üyeye iletilecek.' }
  const { setTransferStatus } = await import('@/lib/aff-transfer')
  try {
    return await setTransferStatus(Number(id), status, who.name, String(note ?? ''))
  } catch (e) {
    console.error('[aff-transfer] status failed', e)
    return { ok: false, message: 'Kaydedilemedi, tekrar dene.' }
  }
}

export async function transferSettingsAction(input: TransferSettings): Promise<Result> {
  const who = await staff()
  if (!who) return { ok: false, message: 'Bu işlem için Telegram moderasyon yetkisi gerekiyor.' }
  if (!who.owner) return { ok: false, message: 'Taşıma ayarlarını ve hediye tutarlarını sadece ana yönetici değiştirebilir.' }
  const { saveTransferSettings } = await import('@/lib/aff-transfer')
  await saveTransferSettings(input)
  return { ok: true, message: 'Ayarlar kaydedildi.' }
}
