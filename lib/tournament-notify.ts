import 'server-only'
import { CANCEL_TEXT, matchHref, type FinishReason } from './tournaments-shared'

/**
 * Messages go out after the response: a round of a large knockout opens hundreds of tables at once,
 * and the player whose move ended the round must not wait for all of them. Never throws.
 */
async function later(run: () => Promise<unknown>) {
  const safe = () => run().catch((error) => console.error('[tournaments] bildirim gönderilemedi', (error as Error).message))
  try {
    const { after } = await import('next/server')
    after(safe)
  } catch {
    await safe()
  }
}

const isMember = (id: string) => !id.startsWith('misafir:')

/** Tells the players of every newly opened match, in the site inbox and on their devices, with a link straight to the table. */
export async function notifyMatchReady(input: {
  /** The tournament; its page goes under the Telegram DM. */
  id?: number
  game: string
  title: string
  round: string
  joinMinutes: number
  /** A shared table: several rivals, and whoever stays away is out while the others play on. */
  shared?: boolean
  matches: { tableId: string; players: { id: string; name: string }[] }[]
}) {
  const notes = input.matches.flatMap((match) =>
    match.players
      .filter((p) => isMember(p.id))
      .map((p) => {
        const rivals = match.players.filter((x) => x.id !== p.id).map((x) => x.name)
        const who = input.shared ? `Masandakiler: ${rivals.join(', ') || 'belli oldu'}` : `Rakibin: ${rivals[0] ?? 'belli oldu'}`
        const rule = input.shared ? 'masaya girmezsen elenirsin, masa sensiz oynanır' : 'masaya girmezsen maçı hükmen kaybedersin'
        return {
          userId: p.id,
          name: p.name,
          title: 'Turnuva maçın hazır',
          body: `${input.title} · ${input.round}. ${who}. ${input.joinMinutes} dakika içinde ${rule}.`.slice(0, 400),
          url: matchHref({ game: input.game, tableId: match.tableId }),
        }
      }),
  )
  if (!notes.length) return
  await later(async () => {
    const [{ sendMessages }, { sendEach }] = await Promise.all([import('@/lib/inbox'), import('@/lib/push')])
    await sendMessages(notes.map((n) => ({ userId: n.userId, targetLabel: n.name, title: n.title, body: n.body, url: n.url, sentBy: 'Sistem' })))
    await sendEach(notes.map((n) => ({ userId: n.userId, payload: { title: n.title, body: n.body, url: n.url } })))
    if (input.id) {
      const { dmTournament } = await import('@/lib/tournament-telegram')
      const { SITE_URL } = await import('@/lib/seo')
      await dmTournament(
        input.id,
        notes.map((n) => ({
          userId: n.userId,
          tableUrl: `${SITE_URL}${n.url}`,
          notice: { kind: 'davet', title: 'Turnuva maçın hazır', sub: `${input.title} · ${input.round}`, lines: [n.body.replace(/^.*? · .*?\. /, '')] },
        })),
      )
    }
  })
}

/**
 * A points league opens no tables, so nothing else tells its entrants it has begun: they get a
 * Telegram DM with the tournament page. Knockouts and fixture leagues get the "maçın hazır" DM instead.
 */
export async function notifyStarted(id: number) {
  await later(async () => {
    const { getTournament } = await import('@/lib/tournaments')
    const t = await getTournament(id)
    if (!t || t.format !== 'puan') return
    const { announceNotice, dmTournament } = await import('@/lib/tournament-telegram')
    const notice = announceNotice(t, 'basladi')
    const members = t.entries.map((e) => e.userId).filter((u): u is string => !!u && isMember(u))
    await dmTournament(id, members.map((userId) => ({ userId, notice })))
  })
}

/** Rounds announced on their own when they open. Earlier rounds only reach their players by DM. */
export const ANNOUNCED_ROUNDS = ['Çeyrek final', 'Yarı final', 'Final'] as const

/**
 * Sends one announcement without the panel and writes it in the tournament's announcement log as
 * "otomatik". Used when a quarter final, semi final or final opens and when the tournament is over.
 */
export async function announceAuto(id: number, kind: 'tur' | 'bitti', targets: { main: boolean; chat: boolean; dm: boolean }) {
  await later(async () => {
    const { getTournament } = await import('@/lib/tournaments')
    const t = await getTournament(id)
    if (!t) return
    const { announceTournament, logAnnounce } = await import('@/lib/tournament-telegram')
    const result = await announceTournament(t, kind, targets)
    await logAnnounce(id, kind, targets, result, 'otomatik')
  })
}

/** Minutes before the start at which entrants are reminded, largest first. */
export const REMINDER_MINUTES = [15, 5] as const

/** Reminds every entrant, in the site inbox, on their devices and by Telegram DM, that the tournament starts soon. */
export async function notifyStartingSoon(id: number, minutes: number) {
  await later(async () => {
    const { getTournament } = await import('@/lib/tournaments')
    const t = await getTournament(id)
    if (!t || t.status !== 'kayit') return
    const members = t.entries.filter((e): e is typeof e & { userId: string } => !!e.userId && isMember(e.userId))
    if (!members.length) return
    const title = `Turnuva ${minutes} dakika sonra başlıyor`
    const body = `${t.title} birazdan başlıyor. Maçın açılınca bildirim gelecek; ${t.joinMinutes} dakika içinde masaya girmezsen maçı hükmen kaybedersin.`.slice(0, 400)
    const url = `/turnuvalar/${id}`
    const [{ sendMessages }, { sendEach }, { dmTournament }] = await Promise.all([
      import('@/lib/inbox'),
      import('@/lib/push'),
      import('@/lib/tournament-telegram'),
    ])
    await sendMessages(members.map((e) => ({ userId: e.userId, targetLabel: e.nickname, title, body, url, sentBy: 'Sistem' })))
    await sendEach(members.map((e) => ({ userId: e.userId, payload: { title, body, url } })))
    await dmTournament(
      id,
      members.map((e) => ({ userId: e.userId, notice: { kind: 'hatirlatma', title, sub: t.title, lines: [body.replace(/^.*? birazdan başlıyor\. /, '')] } })),
    )
  })
}

/** Tells every entrant that the tournament is off and what came back to their balance. */
export async function notifyCancelled(input: { title: string; reason: FinishReason; entrants: { userId: string; name: string; fee: number }[] }) {
  const why = CANCEL_TEXT[input.reason] ?? 'Turnuva iptal edildi.'
  const notes = input.entrants.filter((e) => isMember(e.userId))
  if (!notes.length) return
  await later(async () => {
    const { sendMessages } = await import('@/lib/inbox')
    await sendMessages(
      notes.map((e) => ({
        userId: e.userId,
        targetLabel: e.name,
        title: `Turnuva iptal edildi: ${input.title}`.slice(0, 120),
        body: e.fee > 0 ? `${why} ${e.fee.toLocaleString('tr-TR')} KC kayıt ücretin hesabına iade edildi.` : why,
        url: '/turnuvalar',
        sentBy: 'Sistem',
      })),
    )
  })
}
