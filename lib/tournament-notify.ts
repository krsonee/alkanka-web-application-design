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
  })
}

/**
 * A new tournament goes out to every Telegram channel/group the panel has connected, with a button to
 * the tournament's own page. Sent after the response; a failed post never blocks saving the tournament.
 */
export async function notifyOpened(input: {
  id: number
  title: string
  startsAt: string | Date
  entryFee: number
  prizePool: number
  prizeUnit: string
  maxPlayers: number
}) {
  if (!Number.isFinite(input.id) || input.id <= 0) return
  await later(async () => {
    const [{ broadcastPodium }, { bold }] = await Promise.all([import('@/lib/telegram-bots'), import('@/lib/tg-format')])
    const starts = new Date(input.startsAt)
    const when = Number.isNaN(starts.getTime())
      ? ''
      : starts.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    const fee = input.entryFee > 0 ? `${input.entryFee.toLocaleString('tr-TR')} KC` : 'Ücretsiz'
    await broadcastPodium((origin) => {
      const url = `${origin.replace(/\/$/, '')}/turnuvalar/${input.id}`
      return {
        kind: 'duyuru',
        title: `Yeni turnuva: ${input.title}`.slice(0, 120),
        sub: when ? `Başlangıç: ${when} (TSİ)` : undefined,
        lines: [
          ['Katılım: ', bold(fee)],
          input.prizePool > 0 ? ['Ödül havuzu: ', bold(`${input.prizePool.toLocaleString('tr-TR')} ${input.prizeUnit}`)] : null,
          input.maxPlayers > 0 ? `Kontenjan: ${input.maxPlayers} kişi` : null,
        ],
        foot: 'Yerini kapmak için hemen kayıt ol.',
        ...(origin ? { button: { text: 'Turnuvaya katıl', url } } : {}),
      }
    })
  })
}

/** "Starts soon" post to the same Telegram channels as the opening post, with the tournament's own link. */
export async function notifyStartingSoon(input: {
  id: number
  title: string
  startsAt: string | Date
  entryFee: number
  maxPlayers: number
  entrants: number
}) {
  if (!Number.isFinite(input.id) || input.id <= 0) return
  await later(async () => {
    const [{ broadcastPodium }, { bold }] = await Promise.all([import('@/lib/telegram-bots'), import('@/lib/tg-format')])
    const starts = new Date(input.startsAt)
    const minutes = Math.max(1, Math.round((starts.getTime() - Date.now()) / 60_000))
    const clock = Number.isNaN(starts.getTime())
      ? ''
      : starts.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' })
    const left = input.maxPlayers > 0 ? Math.max(0, input.maxPlayers - input.entrants) : null
    const fee = input.entryFee > 0 ? `${input.entryFee.toLocaleString('tr-TR')} KC` : 'Ücretsiz'
    await broadcastPodium((origin) => {
      const url = `${origin.replace(/\/$/, '')}/turnuvalar/${input.id}`
      return {
        kind: 'duyuru',
        title: `${input.title} ${minutes} dakika sonra başlıyor`.slice(0, 120),
        sub: clock ? `Başlangıç: ${clock} (TSİ)` : undefined,
        lines: [
          ['Katılım: ', bold(fee)],
          input.entrants > 0 ? `Kayıtlı: ${input.entrants} kişi` : null,
          left !== null ? (left > 0 ? ['Kalan yer: ', bold(String(left))] : 'Kontenjan doldu') : null,
        ],
        foot: left === 0 ? 'Maçlar başlayınca canlı takip et.' : 'Kayıt başlangıçta kapanır, son dakikaya bırakma.',
        ...(origin ? { button: { text: left === 0 ? 'Turnuvayı izle' : 'Turnuvaya katıl', url } } : {}),
      }
    })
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
