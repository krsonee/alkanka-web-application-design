export const ARENA_GAMES = ['tavla', 'okey', 'okey101', 'batak', 'pisti', 'papaz', 'monopoly', 'bilardo', 'blackjack', 'rulet', 'kafa-topu', 'kafa-basketbolu'] as const
/** Seat games run entirely on kanka tables; empty seats can be filled with server bots. */
export const SEAT_TABLE_GAMES = ['okey101', 'batak', 'monopoly', 'pisti', 'papaz'] as const
export type ArenaGame = (typeof ARENA_GAMES)[number]

/** Free daily games; they share the /oyunlar/[oyun] route with the table games. */
export const MINI_GAME_TITLES = { cark: 'Şans Çarkı', sandik: 'Gizemli Sandık', zar: 'Zar At' } as const
export type MiniGame = keyof typeof MINI_GAME_TITLES

export type GameMode = 'bot' | 'pvp'

export const MODE_LABEL: Record<GameMode, string> = {
  bot: 'Bota karşı',
  pvp: 'Oyuncuya karşı',
}

export type ArenaMeta = {
  title: string
  short: string
  image: string
  players: string
  group: number
  category: 'masa' | 'casino' | 'arcade'
  modes: GameMode[]
}

export const ARENA_META: Record<ArenaGame, ArenaMeta> = {
  tavla: {
    title: 'Tavla',
    short: 'Klasik tavla, gerçek kurallar. Pulları topla, rakibinden önce bitir.',
    image: '/images/games/tavla.png',
    players: '1v1',
    group: 2,
    category: 'masa',
    modes: ['bot', 'pvp'],
  },
  okey: {
    title: 'Okey',
    short: 'Gösterge ve okey taşıyla klasik masa. Elini ilk açan kazanır.',
    image: '/images/games/okey.png',
    players: '4 kişilik masa',
    group: 2,
    category: 'masa',
    modes: ['bot', 'pvp'],
  },
  okey101: {
    title: '101 Okey',
    short: '101 sayıyla el aç, çift git, işle. Eli bitir, en az cezayla masadan kalk.',
    image: '/images/games/okey101.png',
    players: '4 kişi, boş koltuğa bot',
    group: 2,
    category: 'masa',
    modes: ['pvp'],
  },
  batak: {
    title: 'Batak',
    short: 'İhaleli batak. İhaleyi al, kozu seç, sözünü tut; batan ihalesi kadar yer.',
    image: '/images/games/batak.png',
    players: '4 kişi, boş koltuğa bot',
    group: 2,
    category: 'masa',
    modes: ['pvp'],
  },
  pisti: {
    title: 'Pişti',
    short: 'Aynı kartla ya da valeyle yeri topla, tek kartı yakala pişti yap. 101 ya da 151 puana ilk ulaşan kazanır.',
    image: '/images/games/pisti.png',
    players: '2 kişi ya da 4 kişi eşli, boş koltuğa bot',
    group: 2,
    category: 'masa',
    modes: ['pvp'],
  },
  papaz: {
    title: 'Papaz Kimde',
    short: 'Eşlerini yere at, yanındakinden kapalı kart çek. Maça Papaz elinde kalan kaybeder.',
    image: '/images/games/papaz.png',
    players: '2-6 kişi, boş koltuğa bot',
    group: 2,
    category: 'masa',
    modes: ['pvp'],
  },
  monopoly: {
    title: 'Jakopoly',
    short: 'Zar at, mülk al, ev ve otel dik. Rakiplerini iflas ettiren son patron kazanır.',
    image: '/images/games/monopoly.png',
    players: '2-8 kişi, boş koltuğa bot',
    group: 2,
    category: 'masa',
    modes: ['pvp'],
  },
  bilardo: {
    title: 'Bilardo',
    short: '8 top bilardo. Grubunu temizle, siyahı son deliğe yolla.',
    image: '/images/games/bilardo.png',
    players: '1v1',
    group: 2,
    category: 'masa',
    modes: ['bot', 'pvp'],
  },
  blackjack: {
    title: 'Blackjack',
    short: '21’e en yakın el kazanır. Kart çek, dur ya da ikiye katla.',
    image: '/images/games/blackjack.png',
    players: 'Krupiyeye karşı',
    group: 2,
    category: 'casino',
    modes: ['bot', 'pvp'],
  },
  rulet: {
    title: 'Rulet',
    short: 'Avrupa ruleti. Renk, tek-çift ya da sayına oyna, top nereye düşecek?',
    image: '/images/games/rulet.png',
    players: 'Masaya karşı',
    group: 2,
    category: 'casino',
    modes: ['bot', 'pvp'],
  },
  'kafa-topu': {
    title: 'Kafa Topu',
    short: 'Koca kafalı futbol. Zıpla, kafa vur, 90 saniyede rakibinden fazla gol at.',
    image: '/images/games/kafa-topu.png',
    players: '1v1',
    group: 2,
    category: 'arcade',
    modes: ['bot', 'pvp'],
  },
  'kafa-basketbolu': {
    title: 'Kafa Basketbolu',
    short: 'Koca kafalı basket. Topu kap, potaya kafayla smaç bas, sayıyı kaptır.',
    image: '/images/games/kafa-basketbolu.png',
    players: '1v1',
    group: 2,
    category: 'arcade',
    modes: ['bot', 'pvp'],
  },
}

export type ArenaGameSettings = {
  enabled: boolean
  pvpEnabled: boolean
  bets: number[]
  multiplier: number
  commission: number
  /** Most a member can win against the bot in a day in a game whose score the browser reports. */
  botDailyProfit?: number
  /** Blackjack only: chips for Perfect Pairs and 21+3, kept apart from the main bet's chips. */
  sideBets?: number[]
  image?: string
  /** The uploaded cover is a plain picture with no lettering of its own, so the site prints the game name on it. */
  imageBare?: boolean
}
export type ArenaSettings = Record<ArenaGame, ArenaGameSettings>

/**
 * A cover uploaded from the panel is treated as a finished poster: it usually carries its own logo, title and
 * button, so it is shown whole and the site prints nothing on top of it. Returns that poster, or null when the
 * game uses the built-in cover or the upload is marked as a plain picture.
 */
export function posterCover(settings: ArenaGameSettings): string | null {
  return settings.image && !settings.imageBare ? settings.image : null
}

/** The cover uploaded for each game that has one. `poster` marks a picture that carries its own lettering, so nothing is printed over it. */
export type GameCovers = Record<string, { src: string; poster: boolean }>

export function gameCovers(settings: ArenaSettings): GameCovers {
  const out: GameCovers = {}
  for (const [game, s] of Object.entries(settings)) {
    if (s?.image) out[game] = { src: s.image, poster: !s.imageBare }
  }
  return out
}

/** Bot matches whose result is reported by the player's browser, so the server cannot replay them. */
export const SCORE_BOT_GAMES: readonly ArenaGame[] = ['kafa-topu', 'kafa-basketbolu', 'bilardo']
export const DEFAULT_SCORE_BOT_DAILY_PROFIT = 3000

const base = { enabled: true, pvpEnabled: true, bets: [10, 25, 50, 100, 250, 500, 1000, 2500], commission: 10 }

export const DEFAULT_ARENA: ArenaSettings = {
  tavla: { ...base, multiplier: 2 },
  okey: { ...base, multiplier: 3 },
  okey101: { ...base, multiplier: 2 },
  batak: { ...base, multiplier: 2 },
  monopoly: { ...base, multiplier: 2 },
  pisti: { ...base, multiplier: 2 },
  papaz: { ...base, multiplier: 2 },
  bilardo: { ...base, multiplier: 2 },
  blackjack: { ...base, multiplier: 2, sideBets: [10, 25, 50] },
  rulet: { ...base, multiplier: 1 },
  'kafa-topu': { ...base, multiplier: 2 },
  'kafa-basketbolu': { ...base, multiplier: 2 },
}

/** Seats at the okey bot table: the player plus three bots. */
export const OKEY_BOT_SEATS = 4

/** Blackjack bets are built from stacked chips, so any whole amount between the smallest and largest chip is allowed. */
export function isStackedBet(bet: number, bets: number[]): boolean {
  return bets.length > 0 && Number.isInteger(bet) && bet >= Math.min(...bets) && bet <= Math.max(...bets)
}

/** Side bet chips used when the panel has not set its own. */
export const DEFAULT_BJ_SIDE_BETS = [10, 25, 50]

export function sideBetsOf(s: ArenaGameSettings): number[] {
  return s.sideBets?.length ? s.sideBets : DEFAULT_BJ_SIDE_BETS
}

/** A side bet is off (0) or stacked from side chips, between the smallest and the largest side chip. */
export function isSideStake(amount: number, sideBets: number[]): boolean {
  return amount === 0 || isStackedBet(amount, sideBets)
}

/** Okey pays like a pot: every seat's stake goes to the winner, minus the table commission. */
export function botWinMultiplier(game: ArenaGame, s: ArenaGameSettings, seats = OKEY_BOT_SEATS): number {
  if (game !== 'okey') return s.multiplier
  return Math.round(seats * (1 - s.commission / 100) * 100) / 100
}

/**
 * What decides a win's payout. Only a `multiplier` game reads the panel's multiplier, and only in its
 * bot match: a table with players always pays from the pot, and the casino games pay their own odds.
 */
export type PayoutRule = 'multiplier' | 'pot' | 'odds'
export const PAYOUT_RULE: Record<ArenaGame, PayoutRule> = {
  tavla: 'multiplier',
  bilardo: 'multiplier',
  'kafa-topu': 'multiplier',
  'kafa-basketbolu': 'multiplier',
  okey: 'pot',
  okey101: 'pot',
  batak: 'pot',
  pisti: 'pot',
  papaz: 'pot',
  monopoly: 'pot',
  blackjack: 'odds',
  rulet: 'odds',
}
export const usesMultiplier = (game: ArenaGame) => PAYOUT_RULE[game] === 'multiplier'
/** The table commission is taken wherever a pot is paid out: every game but the two that pay their own odds. */
export const usesCommission = (game: ArenaGame) => PAYOUT_RULE[game] !== 'odds'

/** Highest table commission the panel accepts, in percent. */
export const MAX_COMMISSION = 30

/** A mars in the tavla bot match pays at least this many times the stake. */
export const MARS_MIN_MULTIPLIER = 3

/** What a finished bot match hands back, stake included, before the daily profit cap. */
export function botMatchGross(game: ArenaGame, s: ArenaGameSettings, stake: number, result: 'win' | 'draw' | 'loss', score?: { for: number; against: number } | null) {
  if (result === 'draw') return stake
  if (result !== 'win') return 0
  const mars = game === 'tavla' && score?.for === 15 && score.against === 0
  // Okey reports its finish factor in score.for: okeyle / çiftten 2x, both 4x.
  const okeyBonus = game === 'okey' && [2, 4].includes(Number(score?.for)) ? Number(score?.for) : 1
  return Math.floor(stake * (mars ? Math.max(MARS_MIN_MULTIPLIER, s.multiplier) : botWinMultiplier(game, s) * okeyBonus))
}

/** The "x2" a game's card may promise: the bot match's factor, or null where a win is not a fixed multiple of the stake. */
export function botMatchFactor(game: ArenaGame, s: ArenaGameSettings): number | null {
  return ARENA_META[game].modes.includes('bot') && PAYOUT_RULE[game] !== 'odds' ? botWinMultiplier(game, s) : null
}

/** Games whose table engine seats server bots, so a table can start without a second player. */
export const BOT_TABLE_GAMES = ['okey', 'okey101', 'batak', 'pisti', 'papaz', 'monopoly'] as const
export const isBotTableGame = (game: string) => (BOT_TABLE_GAMES as readonly string[]).includes(game)

/** Seats at a table opened by the lobby's quick-play buttons. */
export const quickSeats = (game: string) => (['okey', 'okey101', 'batak', 'papaz', 'monopoly'].includes(game) ? 4 : 2)

/** Okey and 101 tables are always four seats; a waiting one fills with bots after this many seconds. */
const LEGACY_FILL_GAMES = ['okey', 'okey101']
const LEGACY_FILL_SECONDS = 30
/** A "Hemen eşleş" table waits this long for a rival before bots take the empty seats. */
const QUICK_FILL_SECONDS = 20

/** Seconds a waiting table holds its empty seats for players, or null when bots never fill it. */
export function botFillSeconds(game: string, quick: boolean): number | null {
  if (!isBotTableGame(game)) return null
  if (quick) return QUICK_FILL_SECONDS
  return LEGACY_FILL_GAMES.includes(game) ? LEGACY_FILL_SECONDS : null
}

/** Extra commission points on Okey tables that seat bots, so beating bots is never a coin farm. */
export const BOT_TABLE_EXTRA_COMMISSION = 5
const EXTRA_COMMISSION_GAMES = ['okey']

/** Games where every bot stakes its own seat, like the solo okey table: the pot is always all the seats' stakes. */
export const FULL_POT_GAMES = ['okey101']
export const isFullPotGame = (game: string) => FULL_POT_GAMES.includes(game)

/** Most KC a member can win from bots in one day, shared by the bot games and the full-pot bot tables. */
export const BOT_DAILY_PROFIT_CAP = 1500

/**
 * The one table payout rule: every human stake goes into the pot, the bots together add a single stake,
 * and the commission comes off the top. Stakes left behind by players who quit stay in the pot.
 * At a full-pot game every bot adds its own stake instead, and no extra commission is taken.
 */
export function tablePot(game: string, stake: number, commission: number, seats: { humans: number; bots: number; forfeits?: number }) {
  const forfeits = seats.forfeits ?? 0
  if (isFullPotGame(game) && seats.bots > 0) {
    // A bot that took over a quitter's seat plays on the stake that player left behind.
    const botStake = stake * Math.max(0, seats.bots - forfeits)
    const pot = stake * (seats.humans + seats.bots)
    return { pot, cut: commission, botStake, net: pot * (1 - commission / 100) }
  }
  const seatGame = (SEAT_TABLE_GAMES as readonly string[]).includes(game)
  const botStake = seats.bots > 0 && (seatGame || !forfeits) ? stake : 0
  const pot = stake * (seats.humans + forfeits) + botStake
  const cut = commission + (botStake && EXTRA_COMMISSION_GAMES.includes(game) ? BOT_TABLE_EXTRA_COMMISSION : 0)
  return { pot, cut, botStake, net: pot * (1 - cut / 100) }
}

/** What one winner takes home at a table with these seats, for the lobby and the setup summary. */
export function tableWinAmount(game: string, stake: number, commission: number, seats: { humans: number; bots: number }, winners = 1) {
  return Math.floor(tablePot(game, stake, commission, seats).net / Math.max(1, winners))
}

export function isArenaGame(value: string): value is ArenaGame {
  return (ARENA_GAMES as readonly string[]).includes(value)
}

export function mergeArena(saved: Partial<Record<string, Partial<ArenaGameSettings>>> | null | undefined): ArenaSettings {
  const out = { ...DEFAULT_ARENA }
  for (const g of ARENA_GAMES) {
    const s = saved?.[g]
    if (!s) continue
    const d = DEFAULT_ARENA[g]
    out[g] = {
      enabled: typeof s.enabled === 'boolean' ? s.enabled : d.enabled,
      pvpEnabled: typeof s.pvpEnabled === 'boolean' ? s.pvpEnabled : d.pvpEnabled,
      bets: Array.isArray(s.bets) && s.bets.length ? s.bets.filter((b) => Number.isInteger(b) && b > 0) : d.bets,
      multiplier: typeof s.multiplier === 'number' && s.multiplier >= 1 ? s.multiplier : d.multiplier,
      commission: typeof s.commission === 'number' && s.commission >= 0 && s.commission <= 50 ? s.commission : d.commission,
      ...(typeof s.botDailyProfit === 'number' && Number.isInteger(s.botDailyProfit) && s.botDailyProfit >= 0 ? { botDailyProfit: s.botDailyProfit } : {}),
      ...(typeof s.image === 'string' && /^(https:\/\/|\/)/.test(s.image) ? { image: s.image } : {}),
      ...(s.imageBare === true ? { imageBare: true } : {}),
    }
  }
  return out
}

/** Seconds a player has for each action at a kanka table; when it runs out the server plays for them. */
export const TURN_SECONDS: Partial<Record<ArenaGame, number>> = { tavla: 40, okey: 30, okey101: 40, batak: 25, pisti: 30, papaz: 20, monopoly: 45, bilardo: 35 }

export const RESULT_LABEL: Record<string, string> = { win: 'Kazandı', loss: 'Kaybetti', draw: 'Berabere', refund: 'İade' }
