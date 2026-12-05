import 'server-only'
import type { MirrorBot } from '@/lib/telegram-mirror'
import type { TgHubData } from '@/components/panel/tg-hub-manager'
import { DEFAULT_HUB, LOG_PAGE } from '@/lib/tg-hub-shared'
import { chatLeaderboard, fillGroupDetails, getHub, hookStatus, hubStats, listGlobalBans, listModLog, listTrustLow, weekStart } from '@/lib/tg-hub'
import { listQuiet } from '@/lib/tg-quiet'
import { listLocks } from '@/lib/tg-shield'
import { listTickets, sponsorSupportStats } from '@/lib/tg-support'

const EMPTY_STATS = { deletedWeek: 0, mutedWeek: 0, bannedWeek: 0, joinsBlockedWeek: 0, openTickets: 0, resolvedWeek: 0, avgResolveMin: null, globalBans: 0 }

export async function loadTgHub(bots: MirrorBot[], shareBotId: number | null, linkedMembers: number): Promise<TgHubData> {
  const saved = await getHub().catch(() => DEFAULT_HUB)
  const hub = await fillGroupDetails(saved).catch(() => saved)
  const [stats, log, locks, tickets, sponsorStats, leaders, quiet, bans, trustLow, guardHook, supportHook, shareHook] = await Promise.all([
    hubStats().catch(() => EMPTY_STATS),
    listModLog(LOG_PAGE + 1)
      .then((all) => ({ rows: all.slice(0, LOG_PAGE), hasMore: all.length > LOG_PAGE }))
      .catch(() => ({ rows: [], hasMore: false })),
    listLocks().catch(() => []),
    // Loaded separately so a pile of finished tickets can never push an open one off the list.
    Promise.all([listTickets('open', 40), listTickets('closed', 30)])
      .then(([open, closed]) => [...open, ...closed])
      .catch(() => []),
    sponsorSupportStats(7).catch(() => []),
    chatLeaderboard(weekStart(), new Date(Date.now() + 60_000).toISOString(), 10).catch(() => []),
    listQuiet().catch(() => []),
    listGlobalBans(50).catch(() => []),
    listTrustLow(20).catch(() => []),
    hookStatus(hub.guardBotId),
    hookStatus(hub.supportBotId),
    hookStatus(shareBotId),
  ])
  const rev = await import('@/lib/tg-history').then((m) => m.outsideChangeRev()).catch(() => 0)
  const sponsors = await import('@/lib/sites')
    .then((m) => m.listPublicSponsors())
    .then((list) => list.map((s) => ({ id: String(s.id), name: s.name, logo: s.logoUrl ?? '' })))
    .catch(() => [])
  return { hub, bots, stats, log, locks, quiet, tickets, sponsorStats, leaders, bans, trustLow, guardHook, supportHook, shareBotId, shareHook, linkedMembers, rev, sponsors }
}
