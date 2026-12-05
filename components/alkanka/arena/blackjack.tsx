'use client'

import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import Image from 'next/image'
import { Flag, Hand, Layers, Plus, RotateCcw, ShieldCheck, Split } from 'lucide-react'
import { cn } from '@/lib/utils'
import { blackjackAct, blackjackDeal } from '@/app/actions/arena'
import { BJ_CARD_FLIGHT_MS, BJ_HOLE_PAUSE_MS, RANKS, SUITS, handValue, bjAct, bjActionCost, bjDeal, bjPayout, bjPublic, type BjAction, type BjPublic, type BjState, type Card } from '@/lib/casino'
import type { ArenaGameSettings } from '@/lib/arena'
import { playSound } from '@/lib/sound'
import { formatAC, usePoints } from '../points-context'
import { TableBrand } from './table-brand'
import { ChipPot } from './chip-pot'

/** The deck that cards on this table are dealt from. Each card measures its own distance to it, so it leaves the deck wherever it lands. */
export const DeckOrigin = createContext<RefObject<HTMLElement | null> | null>(null)

/** Discard tray of the table; when `on` turns true every card on the felt flies into it. */
export const DiscardTray = createContext<{ ref: RefObject<HTMLElement | null>; on: boolean } | null>(null)

function useCollect(ref: RefObject<HTMLDivElement | null>) {
  const tray = useContext(DiscardTray)
  const on = !!tray?.on
  useLayoutEffect(() => {
    const el = ref.current
    const target = tray?.ref.current
    if (!on || !el || !target) return
    const rest = el.getBoundingClientRect()
    const to = target.getBoundingClientRect()
    if (!rest.width || !to.width) return
    const scale = el.offsetWidth ? rest.width / el.offsetWidth : 1
    el.style.setProperty('--discard-x', `${(to.left + to.width / 2 - rest.left - rest.width / 2) / scale}px`)
    el.style.setProperty('--discard-y', `${(to.top + to.height / 2 - rest.top - rest.height / 2) / scale}px`)
  }, [on, ref, tray])
  return on
}

function useDealFromDeck() {
  const deck = useContext(DeckOrigin)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const origin = deck?.current
    if (!el || !origin) return
    // The deal animation has already moved the card; measure where it will rest instead.
    el.style.animationName = 'none'
    const rest = el.getBoundingClientRect()
    el.style.animationName = ''
    const from = origin.getBoundingClientRect()
    if (!rest.width || !from.width) return
    // Fullscreen tables are scaled, and the offset is applied inside that scale.
    const scale = el.offsetWidth ? rest.width / el.offsetWidth : 1
    el.style.setProperty('--shoe-x', `${(from.left + from.width / 2 - rest.left - rest.width / 2) / scale}px`)
    el.style.setProperty('--shoe-y', `${(from.top + from.height / 2 - rest.top - rest.height / 2) / scale}px`)
  }, [deck])
  return ref
}

export function PlayingCard({
  card,
  hidden,
  index = 0,
  small,
  medium,
  delayMs,
  anim = 'card-deal',
}: {
  card?: Card
  hidden?: boolean
  index?: number
  small?: boolean
  medium?: boolean
  delayMs?: number
  /** Entrance animation class: `bj-shoe-deal` flies in from the table's deck, `bj-card-flip` turns the card over in place. */
  anim?: string
}) {
  const ref = useDealFromDeck()
  const collecting = useCollect(ref)
  const red = card && (card.s === 1 || card.s === 2)
  const delay = collecting ? (index % 6) * 45 : (delayMs ?? index * 90)
  if (collecting) anim = 'bj-collect'
  if (small || medium) {
    return (
      <div
        ref={ref}
        className={cn(
          anim,
          'relative flex shrink-0 flex-col items-center justify-center rounded-md border shadow-md',
          medium ? 'h-16 w-12 sm:h-20 sm:w-14' : 'h-14 w-10 sm:h-16 sm:w-11',
          medium && '[&>span]:text-base [&>span>span]:text-lg',
          hidden || !card ? 'border-primary/40 bg-secondary' : 'border-border bg-[oklch(0.97_0.01_90)]',
        )}
        style={{ animationDelay: `${delay}ms` }}
        aria-label={hidden || !card ? 'Kapalı kart' : `${RANKS[card.r]} ${SUITS[card.s]}`}
      >
        {hidden || !card ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/images/logos/fist.png" alt="" className="size-7 rounded-full object-cover" />
        ) : (
          <>
            <span
              className={cn(
                'absolute left-1 top-0.5 flex flex-col items-center font-display font-bold leading-none',
                medium ? 'text-sm sm:text-base' : 'text-xs sm:text-sm',
                red ? 'text-[oklch(0.55_0.2_25)]' : 'text-[oklch(0.18_0.01_260)]',
              )}
            >
              {RANKS[card.r]}
              <span className={medium ? 'text-xs sm:text-sm' : 'text-[0.65rem] sm:text-xs'}>{SUITS[card.s]}</span>
            </span>
            {/* Mirrored corner, as on a real card: still readable when the next card or a sideways double covers the top-left. */}
            <span
              aria-hidden="true"
              className={cn(
                'absolute bottom-0.5 right-1 flex rotate-180 flex-col items-center font-display font-bold leading-none',
                medium ? 'text-sm sm:text-base' : 'text-xs sm:text-sm',
                red ? 'text-[oklch(0.55_0.2_25)]' : 'text-[oklch(0.18_0.01_260)]',
              )}
            >
              {RANKS[card.r]}
              <span className={medium ? 'text-xs sm:text-sm' : 'text-[0.65rem] sm:text-xs'}>{SUITS[card.s]}</span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'leading-none',
                medium ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl',
                red ? 'text-[oklch(0.55_0.2_25)]' : 'text-[oklch(0.18_0.01_260)]',
              )}
            >
              {SUITS[card.s]}
            </span>
          </>
        )}
      </div>
    )
  }
  return (
    <div
      ref={ref}
      className={cn(anim, 'relative flex h-24 w-16 shrink-0 flex-col justify-between rounded-lg border p-1.5 shadow-lg sm:h-32 sm:w-22')}
      style={{ animationDelay: `${delay}ms` }}
      aria-label={hidden || !card ? 'Kapalı kart' : `${RANKS[card.r]} ${SUITS[card.s]}`}
    >
      {hidden || !card ? (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg border border-primary/40 bg-secondary">
          <div className="flex size-[80%] items-center justify-center rounded-md border border-primary/30 bg-background">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logos/fist.png" alt="" className="size-10 rounded-full object-cover sm:size-12" />
          </div>
        </div>
      ) : (
        <>
          <div className="absolute inset-0 rounded-lg bg-[oklch(0.97_0.01_90)]" aria-hidden="true" />
          <span className={cn('relative font-display text-sm font-bold leading-none sm:text-lg', red ? 'text-[oklch(0.55_0.2_25)]' : 'text-[oklch(0.18_0.01_260)]')}>
            {RANKS[card.r]}
            <br />
            {SUITS[card.s]}
          </span>
          <span className={cn('relative self-center text-3xl leading-none sm:text-4xl', red ? 'text-[oklch(0.55_0.2_25)]' : 'text-[oklch(0.18_0.01_260)]')} aria-hidden="true">
            {SUITS[card.s]}
          </span>
          <span className={cn('relative rotate-180 font-display text-sm font-bold leading-none sm:text-lg', red ? 'text-[oklch(0.55_0.2_25)]' : 'text-[oklch(0.18_0.01_260)]')} aria-hidden="true">
            {RANKS[card.r]}
          </span>
        </>
      )}
    </div>
  )
}

/** The dealer's second card: dealt face down from the deck, then turned over where it lies. */
export function HoleCard({
  card,
  hidden,
  delayMs,
  small,
  medium,
}: {
  card?: Card
  hidden: boolean
  delayMs?: number
  small?: boolean
  medium?: boolean
}) {
  const [dealtFaceDown] = useState(hidden)
  const turned = !hidden && dealtFaceDown
  return (
    <PlayingCard
      card={hidden ? undefined : card}
      hidden={hidden}
      anim={turned ? 'bj-card-flip' : 'bj-shoe-deal'}
      delayMs={turned ? 0 : delayMs}
      small={small}
      medium={medium}
    />
  )
}

const RESULT_TEXT: Record<string, string> = { blackjack: 'Blackjack!', win: 'Kazandın', push: 'Berabere', loss: 'Krupiye aldı', surrender: 'Teslim oldun' }
const HAND_RESULT: Record<string, string> = { blackjack: 'BJ', win: 'Kazandı', push: 'Berabere', loss: 'Kaybetti', surrender: 'Teslim' }
const DEAL_STEP_MS = 650

type Slot = { who: 'p' | 'd'; i: number }

/** Real dealing order: player, dealer, player, dealer (hole), then extra player cards, then extra dealer cards. */
function dealOrder(playerCount: number, dealerCount: number): Slot[] {
  const order: Slot[] = []
  for (let i = 0; i < 2; i++) {
    if (i < playerCount) order.push({ who: 'p', i })
    if (i < dealerCount) order.push({ who: 'd', i })
  }
  for (let i = 2; i < playerCount; i++) order.push({ who: 'p', i })
  for (let i = 2; i < dealerCount; i++) order.push({ who: 'd', i })
  return order
}

/** Sends cards out one by one. `shown` cards have left the deck; `landed` trails it by one flight, so totals and results never run ahead of the cards. */
function useDealSequence(dealKey: number, total: number) {
  const [state, setState] = useState({ key: dealKey, shown: 0, landed: 0 })
  if (state.key !== dealKey) setState({ key: dealKey, shown: 0, landed: 0 })
  const live = state.key === dealKey
  const shown = live ? Math.min(state.shown, total) : 0
  const landed = live ? Math.min(state.landed, shown) : 0

  useEffect(() => {
    if (shown >= total) return
    const t = setTimeout(
      () => setState((s) => (s.key === dealKey ? { ...s, shown: shown + 1 } : s)),
      shown === 0 ? 250 : DEAL_STEP_MS,
    )
    return () => clearTimeout(t)
  }, [shown, total, dealKey])

  useEffect(() => {
    if (landed >= shown) return
    const t = setTimeout(() => setState((s) => (s.key === dealKey ? { ...s, landed: shown } : s)), BJ_CARD_FLIGHT_MS)
    return () => clearTimeout(t)
  }, [shown, landed, dealKey])

  return { shown, landed }
}

/** True once the dealer's hole card has had time to turn over. */
function useHoleTurned(dealKey: number, open: boolean) {
  const [state, setState] = useState({ key: dealKey, turned: false })
  if (state.key !== dealKey) setState({ key: dealKey, turned: false })
  const turned = open && state.key === dealKey && state.turned

  useEffect(() => {
    if (!open || turned) return
    const t = setTimeout(() => setState({ key: dealKey, turned: true }), BJ_HOLE_PAUSE_MS)
    return () => clearTimeout(t)
  }, [open, turned, dealKey])

  return turned
}

function ValueBadge({ value, dim }: { value: string; dim?: boolean }) {
  return (
    <span className={cn('rounded-full border px-2.5 py-0.5 font-display text-sm font-bold tabular-nums', dim ? 'border-primary/30 bg-background/60 text-foreground' : 'border-primary bg-primary text-primary-foreground')}>
      {value}
    </span>
  )
}

function BjTable({
  hand,
  dealKey,
  busy,
  funds,
  onAct,
  footer,
  onRevealed,
}: {
  hand: BjPublic | null
  dealKey: number
  busy: boolean
  /** KC (or practice chips) available for doubling, splitting and insurance. */
  funds: number
  onAct: (a: BjAction) => void
  footer: React.ReactNode
  /** Called once the finished hand has been fully played out on the felt. */
  onRevealed?: () => void
}) {
  const extra = hand?.activeBet ?? 0
  const insureCost = Math.floor((hand?.hands[0]?.bet ?? 0) / 2)
  const canDouble = !!hand?.canDouble && funds >= extra
  const canSplit = !!hand?.canSplit && funds >= extra
  const canSurrender = !!hand?.canSurrender
  const multi = (hand?.hands.length ?? 0) > 1
  const playerCount = hand?.player.length ?? 0
  const dealerCount = hand ? hand.dealer.length + (hand.dealerHidden ? 1 : 0) : 0
  const order = dealOrder(playerCount, dealerCount)
  const { shown, landed } = useDealSequence(dealKey, order.length)
  const count = (n: number, who: Slot['who']) => order.slice(0, n).filter((s) => s.who === who).length
  const pShown = count(shown, 'p')
  const dShown = count(shown, 'd')
  const pLanded = count(landed, 'p')
  const dLanded = count(landed, 'd')
  const playerCards = hand?.player.slice(0, pShown) ?? []
  const dealerCards = hand?.dealer.slice(0, dShown) ?? []
  const showHole = !!hand?.dealerHidden && dShown >= 2
  const holeOpen = !!hand && !hand.dealerHidden && dShown >= 2
  const holeTurned = useHoleTurned(dealKey, holeOpen)
  // The hand is still being played out until the last card has landed and the hole card has turned.
  const dealing = landed < order.length || (holeOpen && !holeTurned)
  const dealerCounted = holeOpen && !holeTurned ? Math.min(dLanded, 1) : dLanded
  const deckRef = useRef<HTMLDivElement>(null)

  const revealed = !!hand && !dealing && hand.phase === 'done'
  const notifyRevealed = useEffectEvent(() => onRevealed?.())
  useEffect(() => {
    if (revealed) notifyRevealed()
  }, [revealed])

  const jakoLine = !hand
    ? 'Bahsini seç, kartları dağıtayım.'
    : dealing
      ? hand.phase === 'done' && holeOpen
        ? 'Kapalı kartımı açıyorum...'
        : 'Kartlar geliyor...'
      : hand.phase === 'insurance'
        ? 'Bende As açık. Sigorta ister misin?'
        : hand.phase === 'player'
          ? multi
            ? `${hand.active + 1}. el: kart mı, dur mu?`
            : 'Kart mı, dur mu?'
          : hand.result === 'surrender'
            ? 'Teslim oldun, bahsinin yarısı iade.'
            : hand.result === 'loss'
          ? 'Bu el benim, bir dahakine!'
          : hand.result === 'push'
            ? 'Berabere, bahsin iade.'
            : 'Tebrikler, kazancın masada!'

  return (
    <DeckOrigin.Provider value={deckRef}>
    <div className="relative flex flex-col overflow-hidden rounded-3xl border border-primary/30 bg-[color-mix(in_oklch,var(--wood)_80%,var(--background))] p-2 sm:p-3">
      <div className="felt-table relative flex min-h-[30rem] flex-col items-center gap-4 overflow-hidden rounded-[1.25rem] rounded-b-[45%] px-4 pb-10 pt-3 sm:min-h-[34rem] sm:px-10 sm:pb-16">
        <TableBrand />

        <div className="relative flex w-full items-end justify-center gap-3">
          <div className="relative size-24 shrink-0 overflow-hidden rounded-full border-2 border-primary/60 bg-background sm:size-32">
            <Image src="/images/mascots/jako-dealer.png" alt="Krupiye Jako" fill sizes="128px" className="object-cover object-top" priority />
          </div>
          <div className="mb-2 max-w-48 rounded-2xl rounded-bl-sm border border-primary/40 bg-background/85 px-3 py-2 text-xs font-semibold text-foreground sm:text-sm" aria-live="polite">
            {jakoLine}
          </div>
          <div ref={deckRef} className="absolute right-0 top-2 h-14 w-10 rotate-6 rounded-md border border-primary/40 bg-secondary shadow-xl sm:h-20 sm:w-14" aria-hidden="true">
            <div className="absolute inset-1 rounded-sm border border-primary/30 bg-background" />
            <span className="absolute inset-x-0 bottom-1 hidden text-center text-[9px] font-bold uppercase tracking-widest text-primary sm:block">Deste</span>
          </div>
        </div>

        <div className="relative flex flex-col items-center gap-2">
          <div className="flex min-h-24 justify-center -space-x-6 sm:min-h-32 sm:-space-x-8">
            {dealerCards.slice(0, 1).map((c) => (
              <PlayingCard key={`d${dealKey}-0`} card={c} anim="bj-shoe-deal" />
            ))}
            {dShown >= 2 && <HoleCard key={`d${dealKey}-1`} card={dealerCards[1]} hidden={showHole} />}
            {dealerCards.slice(2).map((c, i) => (
              <PlayingCard key={`d${dealKey}-${i + 2}`} card={c} anim="bj-shoe-deal" />
            ))}
          </div>
          {hand && dLanded > 0 && (
            <ValueBadge
              dim
              value={`Krupiye ${handValue(hand.dealer.slice(0, dealerCounted))}${showHole || (holeOpen && !holeTurned) ? '+' : ''}`}
            />
          )}
        </div>

        <svg viewBox="0 0 400 60" className="pointer-events-none relative w-full max-w-md" aria-hidden="true">
          <defs>
            <path id="bj-arc" d="M 20 10 Q 200 70 380 10" />
          </defs>
          <text className="fill-primary font-display text-[15px] font-bold uppercase tracking-[0.25em]">
            <textPath href="#bj-arc" startOffset="50%" textAnchor="middle">
              Blackjack 3:2 öder
            </textPath>
          </text>
          <text y="48" x="200" textAnchor="middle" className="fill-foreground/60 text-[10px] font-semibold uppercase tracking-[0.3em]">
            Krupiye 17’de durur
          </text>
        </svg>

        <div className="relative flex min-h-10 items-center justify-center">
          {!dealing && hand?.phase === 'done' && hand.result && (
            <p
              className={cn(
                'pop-in rounded-full px-5 py-2 font-display text-xl font-bold uppercase',
                hand.result === 'loss' || hand.result === 'surrender' ? 'bg-secondary text-foreground' : 'bg-primary text-primary-foreground',
              )}
              role="status"
            >
              {RESULT_TEXT[hand.result]}
            </p>
          )}
        </div>

        {hand && multi ? (
          <div className="relative flex w-full flex-wrap items-start justify-center gap-3">
            {hand.hands.map((h, i) => {
              const current = hand.phase === 'player' && i === hand.active
              return (
                <div
                  key={i}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-2 transition-colors',
                    current ? 'border-primary bg-background/40' : 'border-dashed border-primary/30',
                  )}
                  aria-current={current ? 'true' : undefined}
                >
                  <div className="flex justify-center -space-x-5">
                    {h.cards.map((c, ci) => <PlayingCard key={`h${i}-${ci}-${c.r}-${c.s}`} card={c} small anim="bj-shoe-deal" />)}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <span className={cn('rounded-full px-2 py-0.5 tabular-nums', current ? 'bg-primary text-primary-foreground' : 'bg-background/70 text-foreground')}>{h.value}</span>
                    <span className="text-foreground/80">{formatAC(h.bet)}</span>
                    {!dealing && h.result && <span className="text-primary">{HAND_RESULT[h.result]}</span>}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
        <div className="relative flex flex-col items-center gap-2">
          <div className="relative flex min-h-28 min-w-32 items-center justify-center rounded-[50%] border-2 border-dashed border-primary/40 px-4 py-2 sm:min-h-36 sm:min-w-44">
            {hand && (
              <span className="absolute -left-3 -top-3 flex size-11 items-center justify-center rounded-full border-4 border-dashed border-primary-foreground/70 bg-primary font-display text-[10px] font-bold text-primary-foreground shadow-lg">
                {formatAC(hand.bet)}
              </span>
            )}
            <div className="flex justify-center -space-x-6 sm:-space-x-8">
              {playerCards.map((c, i) => <PlayingCard key={`p${dealKey}-${i}-${c.r}-${c.s}`} card={c} anim="bj-shoe-deal" />)}
            </div>
            {!hand && <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary/70">Bahis alanı</span>}
          </div>
          {hand && pLanded > 0 && <ValueBadge value={`Senin elin ${handValue(hand.player.slice(0, pLanded))}`} />}
        </div>
        )}
        {hand && hand.insurance > 0 && (
          <p className="relative text-xs font-semibold text-foreground/80">Sigorta: {formatAC(hand.insurance)}</p>
        )}
      </div>

      <div className="relative flex flex-wrap items-center justify-center gap-2 px-2 pb-2 pt-4">
        {hand?.phase === 'insurance' && !dealing ? (
          <>
            <button
              disabled={busy || funds < insureCost}
              onClick={() => onAct('insure')}
              className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50"
            >
              <ShieldCheck className="size-4" aria-hidden="true" /> Sigorta al ({formatAC(insureCost)})
            </button>
            <button disabled={busy} onClick={() => onAct('noInsure')} className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50">
              Sigorta yok
            </button>
          </>
        ) : hand?.phase === 'player' || hand?.phase === 'insurance' || (hand && dealing) ? (
          <>
            <button disabled={busy || dealing} onClick={() => onAct('hit')} className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50">
              <Plus className="size-4" aria-hidden="true" /> Kart çek
            </button>
            <button disabled={busy || dealing} onClick={() => onAct('stand')} className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50">
              <Hand className="size-4" aria-hidden="true" /> Dur
            </button>
            {canDouble && (
              <button disabled={busy || dealing} onClick={() => onAct('double')} className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50">
                <Layers className="size-4" aria-hidden="true" /> İkiye katla
              </button>
            )}
            {canSplit && (
              <button disabled={busy || dealing} onClick={() => onAct('split')} className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50">
                <Split className="size-4" aria-hidden="true" /> Böl
              </button>
            )}
            {canSurrender && (
              <button disabled={busy || dealing} onClick={() => onAct('surrender')} className="flex items-center gap-2 rounded-xl border border-border bg-background/70 px-5 py-3 text-sm font-bold uppercase text-muted-foreground disabled:opacity-50">
                <Flag className="size-4" aria-hidden="true" /> Teslim ol
              </button>
            )}
          </>
        ) : (
          footer
        )}
      </div>
    </div>
    </DeckOrigin.Provider>
  )
}

/** Real-KC blackjack against the house. Every card is dealt on the server. */
export function BlackjackHouse({ settings }: { settings: ArenaGameSettings }) {
  const { points, setBalance, requireLogin } = usePoints()
  const [bet, setBet] = useState(settings.bets[0])
  const [id, setId] = useState<string | null>(null)
  const [hand, setHand] = useState<BjPublic | null>(null)
  const [dealKey, setDealKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function deal() {
    if (busy || !requireLogin()) return
    setBusy(true)
    setError('')
    const res = await blackjackDeal(bet)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    playSound('card')
    setId(res.id)
    setDealKey((k) => k + 1)
    setHand(res.hand)
    setBalance(res.balance)
  }

  async function act(a: BjAction) {
    if (!id || busy) return
    setBusy(true)
    setError('')
    const res = await blackjackAct(id, a)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    playSound(a === 'hit' || a === 'double' || a === 'split' ? 'card' : 'tick')
    setHand(res.hand)
    setBalance(res.balance)
  }

  return (
    <div className="flex flex-col gap-3">
      <BjTable
        hand={hand}
        dealKey={dealKey}
        busy={busy}
        funds={points}
        onAct={act}
        footer={
          <div className="flex flex-col items-center gap-3">
            <ChipPot bets={settings.bets} current={bet} disabled={busy} onPlace={setBet} />
            <button disabled={busy} onClick={deal} className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50">
              <RotateCcw className="size-4" aria-hidden="true" />
              {hand ? 'Yeni el dağıt' : 'Kartları dağıt'}
            </button>
          </div>
        }
      />
      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      <p className="text-center text-xs leading-relaxed text-muted-foreground text-pretty">
        Blackjack 3:2, sigorta 2:1 öder, krupiye 17’de durur. Aynı değerli iki kartı 4 ele kadar bölebilir, ilk iki kartta teslim olup bahsinin yarısını geri alabilirsin. Kartlar sunucuda karılır.
      </p>
    </div>
  )
}

const DUEL_HANDS = 5
const DUEL_CHIPS = 1000
const DUEL_BET = 100

/** Score round for a player-vs-player duel: 5 hands with practice chips. */
export function BlackjackDuel({ onDone }: { onDone: (score: { for: number; against: number }) => void }) {
  const [state, setState] = useState<BjState>(() => bjDeal(DUEL_BET))
  const [chips, setChips] = useState(DUEL_CHIPS - DUEL_BET)
  const [handNo, setHandNo] = useState(1)
  /** Payout already counted in `chips` but not yet shown, because the dealer is still drawing on the felt. */
  const [unseen, setUnseen] = useState(0)

  function settle(s: BjState) {
    if (s.phase !== 'done') return
    const payout = bjPayout(s)
    setChips((c) => c + payout)
    setUnseen(payout)
  }

  function act(a: BjAction) {
    const cost = bjActionCost(state, a)
    if (cost) setChips((c) => c - cost)
    playSound(a === 'hit' || a === 'double' || a === 'split' ? 'card' : 'tick')
    const next = bjAct(state, a)
    setState(next)
    settle(next)
  }

  function nextHand() {
    if (handNo >= DUEL_HANDS) return onDone({ for: chips, against: 0 })
    const s = bjDeal(DUEL_BET)
    playSound('card')
    setChips((c) => c - DUEL_BET)
    setHandNo((n) => n + 1)
    setState(s)
    settle(s)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 text-sm">
        <span className="font-semibold text-foreground">
          El {handNo}/{DUEL_HANDS}
        </span>
        <span className="text-muted-foreground">
          Fiş <strong className="text-primary">{chips - unseen}</strong>
        </span>
      </div>
      <BjTable
        hand={bjPublic(state)}
        dealKey={handNo}
        busy={false}
        funds={chips}
        onAct={act}
        onRevealed={() => setUnseen(0)}
        footer={
          <button onClick={nextHand} className="rounded-xl bg-primary px-6 py-3 text-sm font-bold uppercase text-primary-foreground">
            {handNo >= DUEL_HANDS ? 'Skoru gönder' : 'Sonraki el'}
          </button>
        }
      />
      <p className="text-center text-xs text-muted-foreground">
        {DUEL_CHIPS} antrenman fişiyle {DUEL_HANDS} el oyna. Sonunda daha çok fişi kalan masadaki KC’yi alır.
      </p>
    </div>
  )
}
