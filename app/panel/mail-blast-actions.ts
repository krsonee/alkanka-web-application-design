'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { logPanel } from '@/lib/panel-log'
import { canPanel, getPanelSession } from '@/lib/panel-auth'
import { mailEnabled } from '@/lib/mail'
import { trInputToIso } from '@/lib/tr-time'
import {
  audienceSize,
  cancelBlast,
  createBlast,
  deleteBlastTemplate,
  runMailBlasts,
  saveBlastTemplate,
  sendBlastTest,
  setDailyLimit,
  tournamentMail,
} from '@/lib/mail-blast'
import { BLAST_MAX_DAYS, BLAST_MAX_WAITING, cleanBlast, type BlastAudience, type BlastResult } from '@/lib/mail-blast-shared'

const NO_ACCESS: BlastResult = { ok: false, error: 'Bu bölüm için yetkin yok.' }
const NO_SMTP: BlastResult = { ok: false, error: 'Mail sunucusu (SMTP) ayarlı değil.' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const timeFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })

function cleanAudience(audience: unknown, ref: unknown): { audience: BlastAudience; ref: number | null } | null {
  if (audience === 'verified') return { audience, ref: null }
  const id = Math.floor(Number(ref))
  if (audience === 'tournament' && Number.isFinite(id) && id > 0) return { audience, ref: id }
  return null
}

export async function blastAudienceSize(audience: BlastAudience, ref: number | null): Promise<number> {
  if (!(await canPanel('push'))) return 0
  const a = cleanAudience(audience, ref)
  return a ? audienceSize(a.audience, a.ref) : 0
}

export async function sendBlast(input: {
  subject: string
  html: string
  audience: BlastAudience
  ref: number | null
  label: string
  /** Türkiye-time `YYYY-MM-DDTHH:mm`, empty to send now. */
  at: string
}): Promise<BlastResult> {
  if (!(await canPanel('push'))) return NO_ACCESS
  if (!mailEnabled) return NO_SMTP
  const clean = cleanBlast(input)
  if (!clean.ok) return clean
  const a = cleanAudience(input.audience, input.ref)
  if (!a) return { ok: false, error: 'Kime gideceğini seç.' }
  let sendAt = new Date().toISOString()
  if (input.at) {
    const iso = trInputToIso(input.at)
    const ms = iso ? Date.parse(iso) : NaN
    if (!Number.isFinite(ms)) return { ok: false, error: 'Gönderim zamanı okunamadı.' }
    if (ms < Date.now() - 60_000) return { ok: false, error: 'Geçmiş bir zaman seçilemez.' }
    if (ms > Date.now() + BLAST_MAX_DAYS * 86_400_000) return { ok: false, error: `En fazla ${BLAST_MAX_DAYS} gün sonrasına zamanlanabilir.` }
    sendAt = new Date(ms).toISOString()
  }
  const size = await audienceSize(a.audience, a.ref)
  if (size === 0) return { ok: false, error: 'Bu kitlede mail alabilecek onaylı üye yok.' }
  const session = await getPanelSession()
  const label = String(input.label || '').slice(0, 120) || (a.audience === 'verified' ? 'Onaylı üyeler' : 'Turnuva katılımcıları')
  const id = await createBlast({ ...clean.value, ...a, label, sendAt, by: session?.username ?? '' })
  if (!id) return { ok: false, error: `Aynı anda en fazla ${BLAST_MAX_WAITING} gönderim bekleyebilir. Önce bekleyenlerden birini iptal et.` }
  const now = !input.at || Date.parse(sendAt) <= Date.now() + 30_000
  if (now) after(() => runMailBlasts({ ms: 250_000 }).catch((e) => console.error('[mail-blast] immediate send failed', e)))
  await logPanel('push', now ? 'Toplu mail gönderimi başladı' : 'Toplu mail zamanlandı', clean.value.subject, `${label} · ${size} kişi`)
  revalidatePath('/panel')
  return { ok: true, message: now ? `Gönderim başladı: ${size} kişi.` : `${timeFmt.format(new Date(sendAt))} için zamanlandı (şu an ${size} kişi).` }
}

export async function sendBlastTestAction(input: { to: string; subject: string; html: string }): Promise<BlastResult> {
  if (!(await canPanel('push'))) return NO_ACCESS
  if (!mailEnabled) return NO_SMTP
  const clean = cleanBlast(input)
  if (!clean.ok) return clean
  const to = String(input.to || '').trim()
  if (!EMAIL.test(to)) return { ok: false, error: 'Geçerli bir mail adresi yaz.' }
  const session = await getPanelSession()
  try {
    await sendBlastTest(to, clean.value.subject, clean.value.html, session?.username ?? 'Kanka')
  } catch {
    return { ok: false, error: 'Deneme maili gönderilemedi. Mail sunucusu ayarlarına bak.' }
  }
  return { ok: true, message: `Deneme maili ${to} adresine gönderildi.` }
}

export async function cancelBlastAction(id: number): Promise<BlastResult> {
  if (!(await canPanel('push'))) return NO_ACCESS
  const done = await cancelBlast(Math.floor(id))
  if (!done) return { ok: false, error: 'Bu gönderim artık iptal edilemez.' }
  await logPanel('push', 'Toplu mail iptal edildi', `#${id}`)
  revalidatePath('/panel')
  return { ok: true, message: 'Gönderim durduruldu. Gönderilmiş mailler geri alınamaz.' }
}

export async function saveBlastTemplateAction(input: { title: string; subject: string; html: string }): Promise<BlastResult> {
  if (!(await canPanel('push'))) return NO_ACCESS
  const title = String(input.title || '').trim().slice(0, 80)
  if (!title) return { ok: false, error: 'Şablona bir ad ver.' }
  const clean = cleanBlast(input)
  if (!clean.ok) return clean
  const session = await getPanelSession()
  const r = await saveBlastTemplate({ title, ...clean.value, by: session?.username ?? '' })
  if (r === 'full') return { ok: false, error: 'Şablon sınırı doldu. Kullanmadığın bir şablonu sil.' }
  revalidatePath('/panel')
  return { ok: true, message: r === 'updated' ? 'Şablon güncellendi.' : 'Şablon kaydedildi.' }
}

export async function deleteBlastTemplateAction(id: number): Promise<BlastResult> {
  if (!(await canPanel('push'))) return NO_ACCESS
  await deleteBlastTemplate(Math.floor(id))
  revalidatePath('/panel')
  return { ok: true, message: 'Şablon silindi.' }
}

export async function setBlastLimitAction(limit: number): Promise<BlastResult> {
  if (!(await canPanel('push'))) return NO_ACCESS
  try {
    await setDailyLimit(limit)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Kaydedilemedi.' }
  }
  await logPanel('push', 'Toplu mail günlük sınırı', String(limit))
  revalidatePath('/panel')
  return { ok: true, message: 'Günlük sınır kaydedildi.' }
}

export async function tournamentMailAction(
  id: number,
  kind: 'acilis' | 'basladi' | 'sonuc' = 'acilis',
): Promise<{ subject: string; html: string } | { error: string } | null> {
  if (!(await canPanel('push'))) return null
  return tournamentMail(Math.floor(id), kind === 'sonuc' || kind === 'basladi' ? kind : 'acilis')
}
