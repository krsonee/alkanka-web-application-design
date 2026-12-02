import { BannerCarousel } from '@/components/alkanka/banner-carousel'
import { QuickTiles } from '@/components/alkanka/quick-tiles'
import { EndingCampaigns, FeaturedSponsors } from '@/components/alkanka/partner-sites'
import { TopThree } from '@/components/alkanka/top-three'
import { MembersOnly } from '@/components/alkanka/members-only'
import { getSponsorAccess } from '@/lib/sponsor-access'
import { GuestHero, MarketShowcase, MemberHub, type HubData } from '@/components/alkanka/home/home-hub'
import { TELEGRAM_URL } from '@/components/alkanka/data'
import { liveSlides, MAX_HOME_SLIDES } from '@/lib/custom-slides'
import { toHeroSlides } from '@/components/alkanka/home/v2/hero-slides'
import type { Metadata } from 'next'
import { jsonLd, pageMeta, SITE_NAME, SITE_URL } from '@/lib/seo'
import { resolvedHomeSeo } from '@/lib/site-seo'
import { getShare } from '@/lib/share'
import { getAllContent } from '@/lib/content'
import { listPublicSponsors, pickFeatured } from '@/lib/sites'
import { HIDDEN_KEY, readHidden } from '@/lib/hidden-shared'
import { getKpConfig, levelFor, readLeaderboard } from '@/lib/kanka-puan'
import { getBalance, getMember, historySummary, SIGNUP_BONUS, type Member } from '@/lib/member'
import { getSignupBonus } from '@/lib/site-texts'
import { getStreak } from '@/lib/checkin'
import { getSocialLinks, type SocialLinks } from '@/lib/social'
import { completedTaskIds, listPublicTasks } from '@/lib/tasks'
import { getCemberStatus, myCemberStatus } from '@/lib/cember'
import { listProducts, type MarketProduct } from '@/lib/market'
import { gameCovers, mergeArena, type ArenaSettings } from '@/lib/arena'
import { getHomeV2 } from '@/lib/home-v2'
import { getTelegramAddresses } from '@/lib/telegram-channels'
import { DEFAULT_SOCIAL_LINKS } from '@/lib/social-shared'
import { MemberHomeV2 } from '@/components/alkanka/home/member-home-v2'
import { GuestHomeV2, MemberHomeV2Page } from '@/components/alkanka/home/v2/home-v2'
import { getMiniStatus } from '@/app/actions/wallet'
import { listLeagueMatches, type LeagueMatch } from '@/lib/predictions'
import { homeTournaments } from '@/lib/home-events'

export async function generateMetadata(): Promise<Metadata> {
  const base = pageMeta('anasayfa')
  const [seo, share] = await Promise.all([resolvedHomeSeo(), getShare()])
  const cardTitle = share.title || seo.title
  const cardDescription = share.description || seo.description
  const cardImage = share.image ? { url: share.image, width: 1200, height: 630 } : null
  return {
    ...base,
    title: { absolute: seo.title },
    description: seo.description,
    keywords: seo.keywords,
    openGraph: {
      ...base.openGraph,
      siteName: share.siteName || SITE_NAME,
      title: cardTitle,
      description: cardDescription,
      ...(cardImage ? { images: [cardImage] } : {}),
    },
    twitter: { ...base.twitter, title: cardTitle, description: cardDescription, ...(cardImage ? { images: [cardImage.url] } : {}) },
  }
}
export const dynamic = 'force-dynamic'

function SiteJsonLd({ telegram }: { telegram: string }) {
  const data = [
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/app-icon-512.png`, sameAs: [telegram, ...Object.values(DEFAULT_SOCIAL_LINKS)] },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL, inLanguage: 'tr-TR' },
  ]
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(data)} />
}

async function loadHub(member: Member, products: MarketProduct[]): Promise<HubData> {
  const [balance, streak, tasks, done, cember, cemberMe, matches, summary] = await Promise.all([
    getBalance(member.id).catch(() => 0),
    getStreak(member.id).catch(() => ({ streak: 0, checkedToday: false })),
    listPublicTasks().catch(() => []),
    completedTaskIds(member.id).catch(() => [] as number[]),
    getCemberStatus().catch(() => null),
    myCemberStatus(member.id).catch(() => null),
    listLeagueMatches(member.id).catch(() => [] as LeagueMatch[]),
    historySummary(member.id).catch(() => null),
  ])
  const now = Date.now()
  const upcoming = matches.filter((m) => !m.settled && new Date(m.kickoff).getTime() > now)
  const match = upcoming.find((m) => !m.myPick) ?? upcoming[0] ?? null
  const daily = tasks.filter((t) => t.period === 'daily')
  const doneSet = new Set(done)
  const byPrice = [...products].sort((a, b) => a.price - b.price)
  const goal = byPrice.find((p) => p.price > balance) ?? byPrice[byPrice.length - 1] ?? null
  return {
    name: member.name.length <= 16 ? member.name : member.name.split(' ')[0] || member.name,
    played: summary ? summary.played : null,
    balance,
    streak: streak.streak,
    checkedToday: streak.checkedToday,
    tasksDone: daily.filter((t) => doneSet.has(t.id)).length,
    tasksTotal: daily.length,
    cember,
    cemberMe,
    goal,
    match,
  }
}

export default async function HomePage() {
  const [content, sponsors, ranking, member, allProducts, savedLinks, telegramUrl] = await Promise.all([
    getAllContent(),
    listPublicSponsors().catch(() => []),
    readLeaderboard(500).catch(() => []),
    getMember().catch(() => null),
    listProducts().catch(() => [] as MarketProduct[]),
    getSocialLinks().catch(() => ({}) as SocialLinks),
    getTelegramAddresses(TELEGRAM_URL)
      .then((a) => a.main)
      .catch(() => TELEGRAM_URL),
  ])
  const socialLinks: SocialLinks = savedLinks.telegram ? savedLinks : { ...savedLinks, telegram: telegramUrl }
  const products = allProducts.filter((p) => p.active && p.stock > 0)
  const [hub, bonus, homeV2] = await Promise.all([
    member ? loadHub(member, products) : Promise.resolve(null),
    member ? Promise.resolve(SIGNUP_BONUS) : getSignupBonus().catch(() => SIGNUP_BONUS),
    getHomeV2().catch(() => null),
  ])

  const access = await getSponsorAccess(member)
  const featured = pickFeatured(sponsors)
  const hidden = readHidden(content[HIDDEN_KEY])
  // One list, the panel's, feeds the slider in both designs.
  const live = liveSlides(content, hidden.slide).map((s) => (s.href === TELEGRAM_URL ? { ...s, href: telegramUrl } : s))
  const slides = live.slice(0, MAX_HOME_SLIDES)

  const myIndex = member ? ranking.findIndex((r) => r.userId === member.id) : -1
  const me = member && myIndex >= 0 ? { rank: myIndex + 1, points: ranking[myIndex].kp } : null
  const podium = ranking.slice(0, 3).map((row) => ({ userId: row.userId, name: row.name, points: row.kp }))
  const v2 = homeV2?.home
  const useV2 = !!v2 && v2.fullPage && (member ? v2.enabled : v2.guestEnabled)
  if (v2 && useV2) {
    const [weeklyRaw, mini, tournaments] = await Promise.all([
      readLeaderboard(500, 'hafta').catch(() => []),
      member ? getMiniStatus().catch(() => null) : Promise.resolve(null),
      homeTournaments(),
    ])
    const weekly = weeklyRaw.map((r) => ({ userId: r.userId, name: r.name, points: r.kp }))
    const weeklyIndex = member ? weekly.findIndex((r) => r.userId === member.id) : -1
    const covers = gameCovers(mergeArena(content['arena:settings'] as Partial<ArenaSettings> | null))
    const heroSlides = toHeroSlides(live.filter((s) => s.inNewDesign).slice(0, MAX_HOME_SLIDES))
    return (
      <>
        <SiteJsonLd telegram={telegramUrl} />
        <h1 className="sr-only">AL KANKA: okey, tavla, batak, pişti ve ücretsiz mini oyunlar</h1>
        {member && hub ? (
          <MemberHomeV2Page
            config={v2}
            slides={heroSlides}
            name={hub.name}
            firstTime={hub.played === 0}
            balance={hub.balance}
            kp={me?.points ?? 0}
            weeklyRank={weeklyIndex >= 0 ? weeklyIndex + 1 : null}
            weekly={weekly}
            meId={member.id}
            mini={mini}
            products={products}
            streak={{ days: hub.streak, checkedToday: hub.checkedToday }}
            match={hub.match}
            tournaments={tournaments}
            covers={covers}
          />
        ) : (
          <GuestHomeV2 config={v2} slides={heroSlides} products={allProducts.filter((p) => p.active)} weekly={weekly} bonus={bonus} tournaments={tournaments} covers={covers} />
        )}
      </>
    )
  }

  const levels = member ? await getKpConfig().then((c) => c.levels).catch(() => []) : []
  const lv = levels.length ? levelFor(levels, me?.points ?? 0) : null
  const level = lv
    ? { number: lv.index + 1, name: lv.name, progress: lv.progress, nextName: lv.next?.name ?? null, kpLeft: lv.next ? Math.max(0, lv.next.min - (me?.points ?? 0)) : 0 }
    : null

  return (
    <>
      <SiteJsonLd telegram={telegramUrl} />
      <h1 className="sr-only">AL KANKA: okey, tavla, batak, pişti ve ücretsiz mini oyunlar</h1>
      <div className="flex flex-col gap-4">
        {hub && homeV2?.home.enabled && (
          <MemberHomeV2 data={hub} config={homeV2.home} podium={podium} me={me} products={products} />
        )}
        {!hub && homeV2?.home.guestEnabled && (
          <MemberHomeV2 data={null} config={homeV2.home} podium={podium} me={null} products={products} bonus={bonus} />
        )}
        {hub ? <MemberHub data={hub} podium={podium} me={me} links={socialLinks} level={level} /> : <GuestHero bonus={bonus} />}
        <QuickTiles />
      </div>
      <BannerCarousel slides={slides} />
      <MarketShowcase products={products.slice(0, 6)} balance={hub?.balance ?? null} />
      {access.state === 'open' ? (
        <>
          <FeaturedSponsors main={featured.main} mains={featured.mains} cards={featured.cards} total={featured.total} />
          <EndingCampaigns />
        </>
      ) : (
        <MembersOnly state={access.state} embedded />
      )}
      {!hub && <TopThree rows={podium} me={me} signedIn={Boolean(member)} />}
    </>
  )
}
