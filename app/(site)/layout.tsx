import { BrandProvider } from '@/components/alkanka/brand-context'
import { PointsProvider } from '@/components/alkanka/points-context'
import { Sidebar } from '@/components/alkanka/sidebar'
import { Topbar } from '@/components/alkanka/topbar'
import { LiveRail } from '@/components/alkanka/live-rail'
import { TelegramBubble } from '@/components/alkanka/telegram-bubble'
import { AffTransferButton } from '@/components/alkanka/aff-transfer-button'
import { getChatConfig } from '@/lib/telegram-chat'
import { getTelegramAddresses } from '@/lib/telegram-channels'
import { TELEGRAM_URL, type TelegramLinks } from '@/components/alkanka/data'
import { TelegramAddressProvider } from '@/components/alkanka/telegram-address'
import { MobileNav } from '@/components/alkanka/mobile-nav'
import { Footer } from '@/components/alkanka/footer'
import { AuthModal } from '@/components/alkanka/auth-modal'
import { GuestGate } from '@/components/alkanka/guest-gate'
import { LogoProvider } from '@/components/alkanka/logo-context'
import { getLogos } from '@/lib/content'
import { getSiteTexts } from '@/lib/site-texts'
import { getSocialLinks } from '@/lib/social'
import type { SocialLinks } from '@/lib/social-shared'
import { listPublicSites, listPublicSponsors } from '@/lib/sites'
import { TextsProvider } from '@/components/alkanka/texts-context'
import { getAppSettings } from '@/lib/app-settings'
import { PwaProvider } from '@/components/alkanka/app/pwa-provider'
import { AppPrompts } from '@/components/alkanka/app/app-prompts'
import { FreshBuild } from '@/components/alkanka/app/fresh-build'
import { BUILD } from '@/lib/build-id'
import { SiteTour } from '@/components/alkanka/app/site-tour'
import { getTourSettings } from '@/lib/tour'
import { ReferralLinker } from '@/components/alkanka/community/referral-linker'
import { KpHeartbeat } from '@/components/alkanka/kp/heartbeat'
import { WinnersTicker } from '@/components/alkanka/kp/winners-ticker'
import { JakoAlerts } from '@/components/alkanka/jako-alerts'
import { CatalogProvider } from '@/components/alkanka/catalog-context'
import { SponsorsProvider } from '@/components/alkanka/sponsors-context'
import { getCatalog } from '@/lib/catalog'
import { CemberOverlay } from '@/components/alkanka/cember/cember-overlay'
import { SessionGuard } from '@/components/alkanka/session-guard'
import { TvDockProvider } from '@/components/alkanka/kankatv/tv-dock'
import { BoostStrip } from '@/components/alkanka/boost-strip'
import { currentBoosts } from '@/lib/boosts'
import { after } from 'next/server'
import { runAutoTick } from '@/lib/auto-tick'
import { MarketingTags } from '@/components/alkanka/marketing-tags'
import { getTracking } from '@/lib/marketing'
import { EMPTY_TRACKING } from '@/lib/marketing-shared'
import { TelegramStrip } from '@/components/alkanka/telegram-strip'
import { getTelegramPromo } from '@/lib/telegram-promo'
import { TELEGRAM_PROMO_DEFAULTS } from '@/lib/telegram-promo-config'
import { isSignupClosed } from '@/lib/signup-gate'
import { TournamentMatchBanner } from '@/components/alkanka/arena/tournament-match-banner'

/** Promo bands above the page: gone while a table is being played, and on phones for the whole game page so "Oyna" is on the first screen. */
const CHROME_BAND = '[body:has([data-table-playing])_&]:hidden max-lg:[body:has([data-game-page])_&]:hidden'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  after(() => runAutoTick())
  const [logos, texts, social, sponsors, catalog, chatConfig, appSettings, tourSettings] = await Promise.all([
    getLogos(),
    getSiteTexts(),
    getSocialLinks().catch((): SocialLinks => ({})),
    listPublicSponsors().catch(() => []),
    getCatalog(),
    getChatConfig().catch(() => null),
    getAppSettings(),
    getTourSettings(),
  ])
  const [lookupSponsors, boosts, tracking, tgPromo, signupClosed] = await Promise.all([
    listPublicSites().catch(() => sponsors),
    currentBoosts().catch(() => []),
    getTracking().catch(() => EMPTY_TRACKING),
    getTelegramPromo().catch(() => TELEGRAM_PROMO_DEFAULTS),
    isSignupClosed(),
  ])
  const chatLive = Boolean(chatConfig)
  const searchSponsors = sponsors.map((s) => ({ id: s.id, name: s.name, welcome: s.welcome }))
  const addresses = await getTelegramAddresses(TELEGRAM_URL).catch(() => null)
  const mainTelegram = addresses?.main ?? TELEGRAM_URL
  const tgUrl = (username?: string | null) => (username ? `https://t.me/${username.replace(/^@/, '')}` : mainTelegram)
  const telegram: TelegramLinks = {
    duyuru: mainTelegram,
    sohbet: social.telegram || chatConfig?.inviteUrl || mainTelegram,
    ozelOran: tgUrl(addresses?.usernames['ozel-oran']),
    promo: tgUrl(addresses?.usernames.promo),
  }
  return (
    <TelegramAddressProvider url={mainTelegram}>
    <TextsProvider value={texts}>
    <CatalogProvider value={catalog}>
    <SponsorsProvider value={lookupSponsors}>
    <LogoProvider value={logos}>
    <BrandProvider>
      <PointsProvider>
      <PwaProvider settings={appSettings}>
      <TvDockProvider>
        <Sidebar social={social} telegram={telegram} />
        {chatLive && <LiveRail />}
        {/* In the installed app on an iPhone the page starts under the clock; this keeps scrolled content from showing through it. */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[47] h-[var(--safe-top)] bg-background lg:hidden" />
        <div
          className={
            chatLive
              ? 'min-h-dvh transition-[padding] duration-200 max-lg:pt-[var(--safe-top)] lg:pl-[var(--sidebar-w)] xl:pr-80'
              : 'min-h-dvh transition-[padding] duration-200 max-lg:pt-[var(--safe-top)] lg:pl-[var(--sidebar-w)]'
          }
        >
          {tgPromo.enabled && (
            <div className={CHROME_BAND}>
              {/* Hides the bar before first paint for visitors who already tapped or closed it; same hash as `signature` in telegram-strip.tsx. */}
              <script
                dangerouslySetInnerHTML={{
                  __html: `try{var s=${JSON.stringify(`${tgPromo.text}|${tgPromo.cta}|${tgPromo.url || telegram.duyuru}`)},h=0;for(var c of s)h=(h*31+c.charCodeAt(0))|0;var p=JSON.parse(localStorage.getItem('alkanka-tg-strip')||'null'),d=${Number(tgPromo.reshowDays) || 0};if(p&&p.sig===String(h)&&(d===0||Date.now()-p.at<d*864e5))document.documentElement.dataset.tgStripOff='1'}catch(e){}`,
                }}
              />
              <TelegramStrip
                text={tgPromo.text}
                cta={tgPromo.cta}
                reward={tgPromo.reward}
                href={tgPromo.url || telegram.duyuru}
                reshowDays={tgPromo.reshowDays}
              />
            </div>
          )}
          <Topbar social={social} sponsors={searchSponsors} telegram={telegram} />
          <div className={CHROME_BAND}>
            <WinnersTicker />
          </div>
          <main data-site-main className="mx-auto flex max-w-screen-2xl flex-col gap-10 px-4 py-5 max-sm:gap-8 pb-[calc(6rem+var(--safe-bottom)+var(--app-banner-h,0px))] lg:px-6 lg:pb-[calc(1.25rem+var(--app-banner-h,0px))]">
            <TournamentMatchBanner />
            {boosts.length > 0 && (
              <div className={CHROME_BAND}>
                <BoostStrip boosts={boosts} />
              </div>
            )}
            {children}
            <Footer telegramUrl={mainTelegram} />
          </main>
        </div>
        <MobileNav />
        {chatLive && <TelegramBubble />}
        <AffTransferButton />
        <AuthModal signupClosed={signupClosed} />
        <GuestGate />
        <AppPrompts />
        <FreshBuild build={BUILD} />
        <SiteTour settings={tourSettings} />
        <ReferralLinker />
        <KpHeartbeat />
        <JakoAlerts />
        <CemberOverlay />
        <SessionGuard />
        <MarketingTags settings={tracking} />
      </TvDockProvider>
      </PwaProvider>
      </PointsProvider>
    </BrandProvider>
    </LogoProvider>
    </SponsorsProvider>
    </CatalogProvider>
    </TextsProvider>
    </TelegramAddressProvider>
  )
}
