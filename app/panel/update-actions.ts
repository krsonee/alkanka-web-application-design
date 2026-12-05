'use server'

import { getPanelSession } from '@/lib/panel-auth'
import { markUpdatesRead } from '@/lib/panel-updates'

export async function markUpdatesReadAction(ids: string[]): Promise<{ ok: boolean }> {
  const session = await getPanelSession()
  if (!session || !Array.isArray(ids)) return { ok: false }
  try {
    await markUpdatesRead(session.username, ids.filter((id): id is string => typeof id === 'string').slice(0, 200))
    return { ok: true }
  } catch (error) {
    console.error('[panel:updates] okundu kaydı yazılamadı', error)
    return { ok: false }
  }
}
