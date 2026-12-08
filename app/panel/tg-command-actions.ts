'use server'

import { revalidatePath } from 'next/cache'
import { getPanelSession } from '@/lib/admin-auth'
import { telegramAccess } from '@/lib/panel-modules'
import { logged } from '@/lib/panel-log'
import { setSetting } from '@/lib/tg-hub'
import { GROUP_COMMANDS_KEY, forgetGroupCommandSettings, groupCommandSettings } from '@/lib/tg-guard'
import { cleanCommandSettings, type CommandSettings } from '@/lib/tg-commands-shared'

type Result = { ok: boolean; message: string }

export async function loadGroupCommands(): Promise<CommandSettings> {
  const session = await getPanelSession()
  if (!session || !telegramAccess(session).setup) return {}
  return groupCommandSettings(true)
}

export async function saveGroupCommands(input: CommandSettings): Promise<Result> {
  const session = await getPanelSession()
  if (!session) return { ok: false, message: 'Oturum süresi doldu, yeniden giriş yap.' }
  if (!telegramAccess(session).setup) return { ok: false, message: 'Bot komutlarını değiştirmek için Telegram kurulum yetkisi gerekir.' }
  try {
    await setSetting(GROUP_COMMANDS_KEY, JSON.stringify(cleanCommandSettings(input)))
    forgetGroupCommandSettings()
    revalidatePath('/panel')
    return logged('telegram', { ok: true, message: 'Bot komutları kaydedildi. Bot en geç 1 dakika içinde yeni ayarla çalışır.' })
  } catch (error) {
    console.error('[tg-commands] save failed', error)
    return { ok: false, message: 'Kaydedilemedi, birazdan yeniden dene.' }
  }
}
