'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Flag, LogOut, Sparkles } from 'lucide-react'
import { useTurnAlert } from './use-turn-alert'
import { OkeyBotChat } from './okey-bot-chat'
import { cn } from '@/lib/utils'
import type { GameApi } from './stake-gate'
import { loadSaved, useSaveGame, writeSaved } from './saved-game'
import { MockTile, OkeyRack, ghostTransform, useRack } from './okey-rack'
import { TableBrand } from './table-brand'
import { ThemeDecor, themeSurfaceProps, useTableTheme } from './table-theme'
import { OkeyWinOverlay } from './okey-win'
import { SeatFace } from './seat-face'
import { usePoints } from '../points-context'
import { playSound } from '@/lib/sound'
import useSWR from 'swr'
import {
  COLOR_NAMES,
  chooseDiscard,
  findWinningDiscard,
  finishLabel,
  finishMultiplier,
  isJoker,
  winningKindFor,
  type Okey as OkeyValue,
  type Tile,
} from './okey-engine'
import { botRand, botStep, okeyDeal, seededDeal, type OkeyMove, type OkeyState } from './okey-replay'

const TEXT = ['text-tile-red', 'text-tile-black', 'text-tile-blue', 'text-tile-yellow']
const BOTS = ['Sağ', 'Karşı', 'Sol'] as const
const BOT_NAMES = ['Baykuş', 'Aslan', 'Goril']

type Phase = 'draw' | 'discard' | 'bots' | 'over'

export function TileFace({
  tile,
  okey,
  size = 'md',
  selected,
  onClick,
  label,
}: {
  tile: Tile
  okey: OkeyValue
  size?: 'mini' | 'xs' | 'sm' | 'md' | 'fluid'
  selected?: boolean
  onClick?: () => void
  label?: string
}) {
  if (size === 'fluid') return <FluidTile tile={tile} okey={okey} selected={selected} onClick={onClick} label={label} />
  const joker = isJoker(tile, okey)
  const Comp = onClick ? 'button' : 'span'
  const name = tile.fake ? 'Sahte okey' : `${COLOR_NAMES[tile.color]} ${tile.num}${joker ? ' (okey)' : ''}`
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={label ?? name}
      aria-pressed={onClick ? selected : undefined}
      className={cn(
        'okey-tile-face relative flex shrink-0 flex-col items-center justify-start rounded-md shadow-[inset_0_-4px_0_rgb(0_0_0/0.12),0_2px_4px_rgb(0_0_0/0.3)] transition-transform',
        size === 'md'
          ? 'h-16 w-11 pt-1.5 sm:h-[4.5rem] sm:w-12'
          : size === 'xs'
            ? 'h-8 w-6 rounded pt-0.5'
            : size === 'mini'
              ? 'h-7 w-5 rounded-[3px] pt-0.5 shadow-[inset_0_-2px_0_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.3)] sm:h-11 sm:w-8 sm:rounded-md sm:pt-1'
              : 'h-11 w-8 pt-1',
        selected && '-translate-y-3 ring-2 ring-primary',
        onClick && 'hover:-translate-y-1',
        joker && 'ring-2 ring-primary/80',
      )}
    >
      {tile.fake ? (
        <Sparkles className={cn('text-tile-black', size === 'md' ? 'mt-2 size-6' : size === 'mini' ? 'mt-0.5 size-3 sm:mt-1 sm:size-4' : 'mt-1 size-4')} aria-hidden="true" />
      ) : (
        <>
          <span
            className={cn(
              'font-display font-bold leading-none',
              TEXT[tile.color],
              size === 'md' ? 'text-2xl' : size === 'xs' ? 'text-sm' : size === 'mini' ? 'text-xs sm:text-base' : 'text-base',
            )}
          >
            {tile.num}
          </span>
          <span
            className={cn(
              'rounded-full',
              size === 'md' ? 'mt-1 size-2.5' : size === 'xs' || size === 'mini' ? 'mt-0.5 size-1' : 'mt-1 size-1.5',
              size === 'mini' && 'sm:mt-1 sm:size-1.5',
              ['bg-tile-red', 'bg-tile-black', 'bg-tile-blue', 'bg-tile-yellow'][tile.color],
            )}
          />
        </>
      )}
      {joker && (
        <span
          className={cn(
            'absolute rounded bg-primary font-bold uppercase text-primary-foreground',
            size === 'mini' ? '-top-1.5 px-0.5 text-[6px] leading-tight sm:-top-2 sm:px-1 sm:text-[8px]' : '-top-2 px-1 text-[8px]',
          )}
        >
          Okey
        </span>
      )}
    </Comp>
  )
}

export function TurnSteps({ phase }: { phase: 'draw' | 'discard' | 'wait' }) {
  const steps = [
    { key: 'draw', label: '1. Taş çek', hint: 'Ortadaki desteye ya da yerdeki taşa dokun' },
    { key: 'discard', label: '2. Taş at', hint: 'Taşa çift dokun ya da ıstakadan masaya sürükle' },
  ] as const
  return (
    <ol className="grid grid-cols-2 gap-2" aria-label="Hamle adımları">
      {steps.map((s) => {
        const on = phase === s.key
        return (
          <li
            key={s.key}
            aria-current={on ? 'step' : undefined}
            className={cn('flex flex-col rounded-lg border px-3 py-2', on ? 'border-primary bg-primary/15' : 'border-border opacity-60')}
          >
            <span className={cn('text-xs font-bold uppercase tracking-wide', on ? 'text-primary' : 'text-foreground')}>{s.label}</span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">{s.hint}</span>
          </li>
        )
      })}
    </ol>
  )
}

function FluidTile({ tile, okey, selected, onClick, label }: { tile: Tile; okey: OkeyValue; selected?: boolean; onClick?: () => void; label?: string }) {
  const joker = isJoker(tile, okey)
  const name = tile.fake ? 'Sahte okey' : `${COLOR_NAMES[tile.color]} ${tile.num}${joker ? ' (okey)' : ''}`
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label ?? name}
      aria-pressed={selected}
      className={cn(
        'relative block size-full rounded-[13%/9%] [container-type:size]',
        joker ? 'okey-tile-joker' : 'okey-tile-face okey-tile-body',
        selected && 'ring-2 ring-primary',
      )}
    >
      {tile.fake ? (
        <span className="flex size-full items-center justify-center">
          <Sparkles className="size-1/2 text-tile-black" aria-hidden="true" />
        </span>
      ) : (
        <span className="flex size-full flex-col items-center justify-center gap-[4cqh] pb-[3cqh]">
          <span
            className={cn(
              'font-display font-extrabold leading-none tabular-nums',
              tile.num >= 10 ? 'text-[min(38cqh,46cqw)] tracking-[-0.04em]' : 'text-[min(44cqh,62cqw)] tracking-tight',
              TEXT[tile.color],
            )}
          >
            {tile.num}
          </span>
          <span className={cn('aspect-square w-[15cqw] rounded-full', ['bg-tile-red', 'bg-tile-black', 'bg-tile-blue', 'bg-tile-yellow'][tile.color])} />
        </span>
      )}
    </button>
  )
}

/** Subtle house branding: an engraved ring in the felt and a brass plaque on the rail, like a real club table. */
export function FeltBranding() {
  return <TableBrand />
}

export function TileBack({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('tile-back-porcelain h-8 w-6 rounded-sm', className)} />
}

/** `log` holds the player's draws and discards; the server replays it from the same seed before it pays a win. */
type OkeyGame = OkeyState & { log?: OkeyMove[]; drew?: 'deck' | 'pile' }

const deal = (seed: string | null): OkeyGame => ({ ...(seed ? seededDeal(seed) : okeyDeal()), log: [] })

type OkeySave = { game: OkeyGame; phase: Phase; message: string; seed?: string | null }

const TURN_SECONDS = 30

function SeatAvatar({ initial, turn, progress, urgent, small }: { initial: string; turn: boolean; progress?: number; urgent?: boolean; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-full bg-background/50 p-[3px] shadow-[0_4px_10px_rgb(0_0_0/0.4)]',
        small ? 'size-10 sm:size-12' : 'size-11 sm:size-14',
        turn && progress == null && 'glow-gold ring-2 ring-primary',
      )}
      style={
        progress != null
          ? { background: `conic-gradient(${urgent ? 'var(--destructive)' : 'var(--primary)'} ${progress}turn, color-mix(in oklch, var(--background) 55%, transparent) 0)` }
          : undefined
      }
    >
      <span
        className={cn(
          'flex size-full items-center justify-center rounded-full border-2 font-display font-bold',
          small ? 'text-base sm:text-lg' : 'text-lg sm:text-xl',
          turn ? 'border-primary/60 bg-primary text-primary-foreground' : 'border-tile/30 bg-secondary text-foreground',
        )}
      >
        {initial}
      </span>
    </span>
  )
}

type DrawSource = 'deck' | 'pile'

/**
 * Drag a tile from the deck or the left player's pile onto the rack. Releasing over a rack slot places it there;
 * releasing anywhere a clear distance away still draws, so the player never has to aim precisely.
 */
export function useDrawDrag(onDraw: (src: DrawSource, slot: number | null) => void) {
  const [ghost, setGhost] = useState<{ src: DrawSource; x: number; y: number; w: number; h: number } | null>(null)
  const ghostEl = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)
  const drawRef = useRef(onDraw)
  drawRef.current = onDraw

  const start = (e: ReactPointerEvent, src: DrawSource) => {
    if (e.button !== 0) return
    const sx = e.clientX
    const sy = e.clientY
    const threshold = e.pointerType === 'touch' ? 6 : 10
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const size = src === 'deck' ? { w: box.width * 0.9, h: box.width * 1.26 } : { w: box.width, h: box.height }
    let moved = false
    dragged.current = false
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < threshold) return
      if (!moved) {
        moved = true
        dragged.current = true
        setGhost({ src, x: ev.clientX, y: ev.clientY, ...size })
      }
      if (ghostEl.current) ghostEl.current.style.transform = ghostTransform(ev.clientX, ev.clientY)
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      if (!moved) return
      setGhost(null)
      setTimeout(() => (dragged.current = false), 400)
      if (ev.type === 'pointercancel') return
      const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null
      const slot = el?.closest<HTMLElement>('[data-rack-slot]')
      const far = Math.hypot(ev.clientX - sx, ev.clientY - sy) > 48
      if (slot || el?.closest('[data-rack]') || far) drawRef.current(src, slot ? Number(slot.dataset.rackSlot) : null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return { ghost, ghostEl, start, dragged }
}

/** A staked hand is dealt from the server's seed; the table waits for it so a refresh cannot redeal. */
export function Okey(props: GameApi) {
  const [saved] = useState(() => loadSaved<OkeySave>(props.saveKey))
  const ask = props.serverDeal && !saved ? props.serverDeal : null
  const { data, error, mutate } = useSWR(
    ask ? ['okey-deal', props.saveKey] : null,
    async () => {
      const seed = await ask!()
      if (!seed) throw new Error('Taşlar alınamadı.')
      return seed
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false, revalidateIfStale: false, shouldRetryOnError: false },
  )
  if (ask && !data) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">{error ? 'Taşlar sunucudan alınamadı.' : 'Masa hazırlanıyor…'}</p>
        {error && (
          <button type="button" onClick={() => void mutate()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            Tekrar dene
          </button>
        )}
      </div>
    )
  }
  return <OkeyTable {...props} saved={saved} seed={saved ? (saved.seed ?? null) : (data ?? null)} />
}

function OkeyTable({ finish, saveKey, bet, win: winPayout, leave, saved, seed }: GameApi & { saved: OkeySave | null | undefined; seed: string | null }) {
  const { theme: tableTheme } = useTableTheme('okey')
  const [game, setGame] = useState<OkeyGame>(() => saved?.game ?? deal(seed))
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? 'discard')
  const [active, setActive] = useState(saved?.phase === 'bots' ? 1 : 0)
  const [message, setMessage] = useState(saved?.message ?? 'Sıra sende – bir taş at')
  useSaveGame(saveKey, phase === 'over' || phase === 'bots' ? null : { game, phase, message, seed })
  const [fresh, setFresh] = useState<number | null>(null)
  const [dropOver, setDropOver] = useState(false)
  const [cifte, setCifte] = useState(false)
  const [left, setLeft] = useState(TURN_SECONDS)
  const { member } = usePoints()
  const [botSeed] = useState(() => saveKey ?? String(Math.random()))

  const { deck, indicator, okey, hands, discards } = game
  const hand = hands[0]
  const rack = useRack(hand, okey)
  const boardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    // The play button sits low in the lobby, so the table can mount above the visible part of the page.
    if (window.matchMedia('(max-width: 639px)').matches || board.getBoundingClientRect().top < 0) {
      board.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])
  const selected = rack.selected
  const setSelected = rack.setSelected
  const tileName = (t: Tile) => (t.fake ? 'sahte okey' : `${COLOR_NAMES[t.color]} ${t.num}`)
  const winning = useMemo(() => (phase === 'discard' ? findWinningDiscard(hand, okey) : null), [hand, okey, phase])
  const winningId = winning?.tile.id ?? null
  // A drawn okey is auto-selected, but throwing it can break a finished hand; point the selection at the closing tile instead.
  // A face-down okey hides the fact that the hand is already complete, so turn it up once a finish exists.
  const flipped = rack.flipped
  const toggleFlip = rack.toggleFlip
  useEffect(() => {
    if (winningId === null) return
    for (const t of hand) if (flipped.has(t.id)) toggleFlip(t.id)
    setSelected(winningId)
    setMessage('Elin tamam! Bitirmek için “Eli Bitir”e bas ya da parlayan taşı ortaya at')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winningId])
  const [warnedSkip, setWarnedSkip] = useState(false)
  useEffect(() => {
    if (phase !== 'discard') setWarnedSkip(false)
  }, [phase])

  const [win, setWin] = useState<{
    winner: string
    mine: boolean
    detail: string
    bonus?: string
    mult: number
    tiles: Tile[]
    result: 'win' | 'lose'
    note: string
  } | null>(null)
  const [confirm, setConfirm] = useState<'resign' | 'leave' | null>(null)

  function end(result: 'win' | 'lose' | 'draw', note: string, reveal?: { winner: string; tiles: Tile[]; kind: 'seri' | 'cift'; tile: Tile }) {
    playSound(result === 'win' ? 'win' : result === 'lose' ? 'lose' : 'tick')
    setPhase('over')
    setMessage(note)
    if (reveal && result !== 'draw') {
      const mult = finishMultiplier(reveal.tile, reveal.kind, okey)
      setWin({
        winner: reveal.winner,
        mine: result === 'win',
        detail: finishLabel(reveal.tile, reveal.kind, okey),
        bonus: mult > 1 ? `${mult} kat` : undefined,
        mult,
        tiles: reveal.tiles,
        result,
        note,
      })
      return
    }
    setTimeout(() => finish(result, note), 1200)
  }

  function resign() {
    setConfirm(null)
    playSound('lose')
    setPhase('over')
    setMessage('Pes ettin.')
    finish('lose', 'Pes ettin, el rakiplerin oldu.')
  }

  function drawDeck(slot: number | null = null) {
    if (phase !== 'draw') return
    if (!deck.length) return end('draw', 'Ortada taş kalmadı, el berabere bitti.')
    const nextDeck = [...deck]
    const tile = nextDeck.pop()!
    playSound('tile')
    setGame({ ...game, deck: nextDeck, hands: [[...hand, tile], ...hands.slice(1)], drew: 'deck' })
    if (slot != null) rack.placeAt(tile.id, slot)
    if (isJoker(tile, okey)) rack.hide(tile.id)
    setSelected(tile.id)
    setFresh(tile.id)
    setPhase('discard')
    setMessage(isJoker(tile, okey) ? 'Okey geldi! Açmak için taşa dokun' : 'Şimdi bir taş at')
  }

  function takeDiscard(slot: number | null = null) {
    if (phase !== 'draw') return
    const pile = discards[3]
    if (!pile.length) return
    const tile = pile[pile.length - 1]
    const nextDiscards = discards.map((d, i) => (i === 3 ? d.slice(0, -1) : d))
    playSound('tile')
    setGame({
      ...game,
      discards: nextDiscards,
      hands: [[...hand, tile], ...hands.slice(1)],
      taken: [...(game.taken ?? []), tile],
      drew: 'pile',
    })
    if (slot != null) rack.placeAt(tile.id, slot)
    setSelected(tile.id)
    setFresh(tile.id)
    setPhase('discard')
    setMessage('Şimdi bir taş at')
  }

  function discard(tileId: number | null) {
    if (phase !== 'discard' || tileId === null) return
    const tile = hand.find((t) => t.id === tileId)
    if (!tile) return
    // Any tile whose removal leaves a complete hand closes it; a drawn okey often makes several tiles valid finishes.
    const closing = winningKindFor(hand, tileId, okey)
    if (closing) return finishHand({ tile, kind: closing })
    if (winning && !warnedSkip) {
      playSound('error')
      setWarnedSkip(true)
      setSelected(winning.tile.id)
      setMessage(`Bu taşı atarsan el bitmez. Bitirmek için ${tileName(winning.tile)} taşını at (yine de atmak için tekrar at)`)
      return
    }
    playSound('tile')
    const next: OkeyGame = {
      ...game,
      hands: [hand.filter((t) => t.id !== tileId), ...hands.slice(1)],
      discards: discards.map((d, i) => (i === 0 ? [...d, tile] : d)),
      log: [...(game.log ?? []), { d: game.drew, t: tileId }],
      drew: undefined,
    }
    setGame(next)
    writeSaved(saveKey, { game: next, phase: 'bots', message: `${BOT_NAMES[0]} düşünüyor…`, seed } satisfies OkeySave)
    setSelected(null)
    setFresh(null)
    setActive(1)
    setPhase('bots')
    setMessage(`${BOT_NAMES[0]} düşünüyor…`)
  }

  function finishHand(closing: { tile: Tile; kind: 'seri' | 'cift' } | null = winning) {
    if (!closing) return
    const rest = hand.filter((t) => t.id !== closing.tile.id)
    setGame({
      ...game,
      hands: [rest, ...hands.slice(1)],
      discards: discards.map((d, i) => (i === 0 ? [...d, closing.tile] : d)),
      log: [...(game.log ?? []), { d: game.drew, t: closing.tile.id }],
      drew: undefined,
    })
    const mult = finishMultiplier(closing.tile, closing.kind, okey)
    const label = finishLabel(closing.tile, closing.kind, okey)
    end('win', mult > 1 ? `${label}! ${mult} kat kazandın.` : 'Elini açtın! Masayı sen aldın.', {
      winner: 'Sen',
      tiles: rest,
      kind: closing.kind,
      tile: closing.tile,
    })
  }

  function sort(mode: 'seri' | 'cift') {
    rack.arrange(mode)
  }

  useEffect(() => {
    if (phase !== 'bots') return
    const timers: ReturnType<typeof setTimeout>[] = []
    let state = game
    const step = (bot: number) => {
      timers.push(
        setTimeout(() => {
          const played = botStep(state, bot, botRand(seed, state.log?.length ?? 0, bot))
          if (played.kind === 'empty') {
            end('draw', 'Ortada taş kalmadı, el berabere bitti.')
            return
          }
          state = { ...state, ...played.state }
          setGame(state)
          playSound('tile')
          if (played.kind === 'win') {
            end('lose', `${BOT_NAMES[bot - 1]} elini açtı. Bu masa onun.`, {
              winner: BOT_NAMES[bot - 1],
              tiles: played.rest,
              kind: played.finish,
              tile: played.tile,
            })
            return
          }
          if (bot < 3) {
            setActive(bot + 1)
            setMessage(`${BOT_NAMES[bot]} düşünüyor…`)
            step(bot + 1)
          } else
            timers.push(
              setTimeout(() => {
                setActive(0)
                setLeft(TURN_SECONDS)
                setPhase('draw')
                setMessage(`Sıra sende – desteden ya da ${BOT_NAMES[2]}’in taşından çek`)
              }, 500),
            )
          // Bots take a short human-like pause (0.7–1.2 s) so a full round stays under ~4 s.
        }, 700 + Math.random() * 500),
      )
    }
    step(1)
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const autoPlay = useRef<() => void>(() => {})
  autoPlay.current = () => {
    if (phase === 'draw') {
      setMessage('Süren doldu, otomatik çekildi')
      drawDeck()
    } else if (phase === 'discard') {
      const id = fresh != null && hand.some((t) => t.id === fresh) ? fresh : chooseDiscard(hand, okey).id
      discard(id)
    }
  }

  useEffect(() => {
    if (phase !== 'draw' && phase !== 'discard') return
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'draw' && phase !== 'discard') return
    if (left === 0) autoPlay.current()
    else if (left <= 5) playSound('tick')
  }, [left, phase])

  const pileTop = (i: number) => discards[i][discards[i].length - 1]

  function onDoubleTile(tile: Tile) {
    if (phase === 'discard') discard(tile.id)
    else if (isJoker(tile, okey) && !tile.fake) rack.toggleFlip(tile.id)
  }

  const drawDrag = useDrawDrag((src, slot) => (src === 'deck' ? drawDeck(slot) : takeDiscard(slot)))
  const drawGhostTile = drawDrag.ghost?.src === 'pile' ? pileTop(3) : null

  const canDiscard = phase === 'discard'
  const myTurn = phase === 'draw' || phase === 'discard'
  const urgent = myTurn && left <= 5
  useTurnAlert(phase === 'draw')
  const toast = winning && canDiscard ? `Bitirebilirsin – ${tileName(winning.tile)} taşını at` : message

  const seat = (p: 0 | 1 | 2 | 3) => {
    const name = p === 0 ? 'Sen' : BOT_NAMES[p - 1]
    const initials = p === 0 ? 'SN' : name.slice(0, 2).toLocaleUpperCase('tr-TR')
    const isActive = p === 0 ? myTurn : phase === 'bots' && active === p
    return (
      <div
        className={cn('okt-pl', `okt-p${p}`, isActive && 'active', p === 0 && urgent && 'urgent')}
        style={{ '--p': p === 0 && myTurn ? left / TURN_SECONDS : 1 } as CSSProperties}
      >
        <div className="okt-av" aria-hidden="true">
          <SeatFace userId={p === 0 ? member?.id : null} botSeed={p === 0 ? null : `${name}-${botSeed}`} initials={initials} />
        </div>
        <div className="okt-nm">{name}</div>
        <span className="sr-only">
          {p === 0 ? (myTurn ? `Sıra sende, ${left} saniye` : 'Bekliyorsun') : `${BOTS[p - 1]} oyuncu, ${hands[p].length} taş${isActive ? ', oynuyor' : ''}`}
        </span>
      </div>
    )
  }

  const pile = (i: 0 | 1 | 2 | 3) => {
    const t = pileTop(i)
    const canTake = i === 3 && phase === 'draw' && !!t
    const canDrop = i === 0 && canDiscard && selected !== null
    return (
      <div className={cn('okt-pile okt-box', `okt-pile${i}`, canTake && 'can')}>
        {t && <MockTile tile={t} okey={okey} />}
        {canTake && (
          <button
            type="button"
            onPointerDown={(e) => drawDrag.start(e, 'pile')}
            onClick={() => !drawDrag.dragged.current && takeDiscard()}
            aria-label={`Yerdeki taşı al: ${tileName(t)}`}
            className="okt-hit"
          />
        )}
        {canDrop && <button type="button" onClick={() => discard(selected)} aria-label="Seçili taşı at" className="okt-hit" />}
      </div>
    )
  }

  return (
    <div ref={boardRef} className="scroll-mt-20">
      <div className="okt font-sans" {...themeSurfaceProps(tableTheme)}>
        <TableBrand center={false} plaque={false} corners={false} jako={false} />
        <ThemeDecor theme={tableTheme} />
        <div className="okt-logo" aria-hidden="true">
          ALKANKA
        </div>
        <div className={cn('okt-drop', dropOver && 'on')} aria-hidden="true" />
        <div className="okt-rot" aria-hidden="true">
          Daha büyük taşlar için telefonu yan çevir
        </div>

        {seat(2)}
        {seat(3)}
        {seat(1)}
        {seat(0)}

        {pile(2)}
        {pile(1)}
        {pile(3)}
        {pile(0)}

        <button
          type="button"
          className="okt-deck"
          data-on={phase === 'draw' || undefined}
          onPointerDown={(e) => phase === 'draw' && drawDrag.start(e, 'deck')}
          onClick={() => !drawDrag.dragged.current && drawDeck()}
          disabled={phase !== 'draw'}
          aria-label={`Ortadan taş çek, ${deck.length} taş kaldı`}
        >
          <span className="okt-stack" aria-hidden="true">
            <span className="okt-box absolute inset-0">
              <MockTile back />
            </span>
            <span className="okt-box absolute inset-0">
              <MockTile back />
            </span>
            <span className="okt-box absolute inset-0">
              <MockTile back />
            </span>
          </span>
          <span className="okt-num">{deck.length} taş</span>
        </button>
        <div className="okt-ind okt-box">
          <MockTile tile={indicator} okey={{ color: -2, num: -2 }} label={`Gösterge: ${tileName(indicator)}`} />
        </div>
        <div className="okt-lbl" aria-hidden="true">
          Gösterge
        </div>

        <div className="okt-side">
          {winning && canDiscard && (
            <button type="button" className="okt-btn gold" onClick={() => finishHand()}>
              Eli Bitir
            </button>
          )}
          <button type="button" className="okt-btn" onClick={() => rack.arrange('seri')}>
            Seri Diz
          </button>
          <button type="button" className="okt-btn" onClick={() => rack.arrange('cift')}>
            Çift Diz
          </button>
          <button
            type="button"
            className="okt-btn gold"
            aria-pressed={cifte}
            onClick={() => {
              const on = !cifte
              setCifte(on)
              if (on) rack.arrange('cift')
              setMessage(on ? 'Çifte gidiyorsun – 7 çift topla' : 'Çifte gitmekten vazgeçtin')
            }}
          >
            Çifte Git
          </button>
        </div>
        <dl className="okt-info">
          <dt>Masa</dt>
          <dd>{bet.toLocaleString('tr-TR')}</dd>
          <dt>Kazanç</dt>
          <dd>{(winPayout ?? Math.floor(bet * 2.7)).toLocaleString('tr-TR')}</dd>
        </dl>
        <div className="okt-toast" aria-live="polite">
          {toast}
        </div>
        <div className="okt-exit">
          <button type="button" className="okt-btn" disabled={phase === 'over'} onClick={() => setConfirm('resign')}>
            <Flag aria-hidden="true" />
            Pes et
          </button>
          {leave && (
            <button type="button" className="okt-btn" disabled={phase === 'over'} onClick={() => setConfirm('leave')}>
              <LogOut aria-hidden="true" />
              Ayrıl
            </button>
          )}
          <OkeyBotChat bots={BOT_NAMES} />
        </div>

        <OkeyRack
          variant="table"
          hand={hand}
          okey={okey}
          rack={rack}
          highlight={fresh}
          looseDiscard={canDiscard}
          onDoubleTile={onDoubleTile}
          onDropOut={(id, kind) => {
            if (kind === 'finish' && !winningKindFor(hand, id, okey)) {
              playSound('error')
              setMessage(winning ? `Bu taşla bitmiyor – ${tileName(winning.tile)} taşını at` : 'Bu elle henüz bitemezsin')
              return
            }
            discard(id)
          }}
          onDropHover={(k) => setDropOver(k === 'discard' || k === 'finish')}
        />
      </div>

      {win && (
        <OkeyWinOverlay
          winner={win.winner}
          mine={win.mine}
          detail={win.detail}
          bonus={win.bonus}
          tiles={win.tiles}
          okey={okey}
          actionLabel="Sonucu gör"
          onClose={() => {
            setWin(null)
            finish(win.result, win.note, { for: win.mult, against: 0 }, { log: game.log ?? [] })
          }}
        />
      )}

      {confirm &&
        createPortal(
          <div role="alertdialog" aria-modal="true" aria-labelledby="okey-confirm-title" className="fixed inset-0 z-[130] flex items-center justify-center bg-[rgb(8_8_10/0.7)] p-4 backdrop-blur-md">
            <div className="okw-card flex w-full max-w-sm flex-col gap-4 rounded-2xl p-5 text-center">
              <div className="flex flex-col gap-1">
                <h2 id="okey-confirm-title" className="text-lg font-bold text-[var(--okt-porcelain)]">
                  {confirm === 'resign' ? 'Pes etmek istiyor musun?' : 'Masadan ayrılmak istiyor musun?'}
                </h2>
                <p className="text-pretty text-sm leading-relaxed text-[var(--okt-mist)]">
                  {bet > 0 ? `El kaybedilmiş sayılır, ${bet.toLocaleString('tr-TR')} KC bahsin gider.` : 'Bu el bahissiz, ayrılırsan el burada biter.'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirm(null)}
                  className="flex-1 rounded-full bg-[rgb(255_255_255/0.08)] px-4 py-2.5 text-sm font-semibold text-[var(--okt-porcelain)] hover:bg-[rgb(255_255_255/0.14)]"
                >
                  Devam et
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm === 'resign') resign()
                    else {
                      setConfirm(null)
                      setPhase('over')
                      leave?.()
                    }
                  }}
                  className="flex-1 rounded-full bg-[var(--okt-red)] px-4 py-2.5 text-sm font-bold text-[var(--okt-porcelain)] hover:brightness-110"
                >
                  {confirm === 'resign' ? 'Pes et' : 'Ayrıl'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {drawDrag.ghost &&
        createPortal(
          <div
            ref={drawDrag.ghostEl}
            aria-hidden="true"
            className="okt-ghost"
            style={{ transform: ghostTransform(drawDrag.ghost.x, drawDrag.ghost.y) }}
          >
            <div style={{ width: drawDrag.ghost.w, height: drawDrag.ghost.h }}>
              {drawGhostTile ? <MockTile tile={drawGhostTile} okey={okey} /> : <MockTile back />}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

