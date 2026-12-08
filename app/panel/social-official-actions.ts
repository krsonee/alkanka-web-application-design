'use server'

import { revalidatePath } from 'next/cache'
import { isPanelOwner } from '@/lib/admin-auth'
import { logPanel } from '@/lib/panel-log'
import { OFFICIAL_LABEL, isOfficialPlatform } from '@/lib/social-official-shared'
import { disconnectOfficial, saveOfficialApp } from '@/lib/social-official'

type Result = { ok: boolean; message: string }
const DENIED: Result = { ok: false, message: 'Bu ayarı sadece ana yönetici değiştirebilir.' }

export async function saveOfficialAppAction(platform: string, clientId: string, clientSecret: string): Promise<Result> {
  if (!(await isPanelOwner())) return DENIED
  if (!isOfficialPlatform(platform)) return { ok: false, message: 'Platform tanınmadı.' }
  try {
    await saveOfficialApp(platform, String(clientId ?? ''), String(clientSecret ?? ''))
  } catch (e) {
    const known = e instanceof Error && !('code' in e) ? e.message : 'Kaydedilemedi.'
    return { ok: false, message: known }
  }
  await logPanel('social', 'Resmi hesap uygulama anahtarı kaydedildi', OFFICIAL_LABEL[platform])
  revalidatePath('/panel')
  return { ok: true, message: 'Kaydedildi. Şimdi "Hesabı bağla"ya basabilirsin.' }
}

export async function disconnectOfficialAction(platform: string): Promise<Result> {
  if (!(await isPanelOwner())) return DENIED
  if (!isOfficialPlatform(platform)) return { ok: false, message: 'Platform tanınmadı.' }
  await disconnectOfficial(platform)
  await logPanel('social', 'Resmi hesap bağlantısı kesildi', OFFICIAL_LABEL[platform])
  revalidatePath('/panel')
  return { ok: true, message: 'Bağlantı kesildi.' }
}
