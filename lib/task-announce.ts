import 'server-only'
import { listTasks, type TaskRecord } from '@/lib/tasks'
import type { DmButton } from '@/lib/tg-hub-shared'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const PERIOD: Record<string, string> = { daily: 'Günlük görev', weekly: 'Haftalık görev', monthly: 'Aylık görev', once: 'Tek seferlik görev' }

async function site() {
  const { SITE_URL } = await import('@/lib/seo')
  return SITE_URL.replace(/\/$/, '')
}

export async function findTask(id: number): Promise<TaskRecord | null> {
  return (await listTasks()).find((t) => t.id === id) ?? null
}

export async function taskUrl(id: number) {
  return `${await site()}/gorevler?gorev=${id}`
}

/** Editable starting text for a task: same words for the DM and the channel post. */
export async function taskText(t: TaskRecord) {
  const lines = [`🎯 <b>${esc(t.title)}</b>`, '', `${PERIOD[t.period] ?? 'Yeni görev'} sitede seni bekliyor!`]
  if (t.detail) lines.push(esc(t.detail.slice(0, 500)))
  if (t.points > 0) lines.push('', `Ödül: <b>${new Intl.NumberFormat('tr-TR').format(t.points)} KP</b>`)
  if (t.cap > 0) lines.push(`İlk ${t.cap} kişi alır.`)
  if (t.endsAt) {
    const d = new Date(t.endsAt)
    if (!Number.isNaN(d.getTime())) lines.push(`Son gün: <b>${new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(d)}</b>`)
  }
  lines.push('', 'Hemen tamamla, ödülü kap 👇')
  return lines.join('\n')
}

export async function taskSeed(id: number): Promise<{ text: string; buttons: DmButton[] } | null> {
  const t = await findTask(id)
  if (!t) return null
  return { text: await taskText(t), buttons: [{ text: 'Görevi yap', url: await taskUrl(t.id), style: 'success' }] }
}

/** A Post Merkezi draft with the main channel already chosen; media and buttons are added there. */
export async function taskPostDraft(t: TaskRecord) {
  const { mainChannel } = await import('@/lib/tournament-telegram')
  const { getChatConfig } = await import('@/lib/telegram-chat')
  const [channel, chat] = await Promise.all([mainChannel().catch(() => null), getChatConfig().catch(() => null)])
  const url = await taskUrl(t.id)
  const content = {
    text: await taskText(t),
    media: [],
    buttons: [[{ id: `g${t.id}${Date.now().toString(36)}`, kind: 'link', label: 'Görevi yap', value: url, track: true }]],
    options: { silent: false, protect: false, preview: false, pin: false, unpinHours: 0, deleteHours: 0, sponsorId: '' },
  }
  return { content, chatIds: channel?.chatId ? [String(channel.chatId)] : [], botId: chat?.botId ?? null }
}
