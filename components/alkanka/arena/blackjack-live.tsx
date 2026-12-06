"use client";

import Image from "next/image";
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import {
  ArrowLeft,
  Armchair,
  Check,
  Eye,
  EyeOff,
  Hand,
  Layers,
  Loader2,
  LogOut,
  Flag,
  Play,
  Plus,
  ShieldCheck,
  Split,
  Trophy,
} from "lucide-react";
import type { ArenaGameSettings } from "@/lib/arena";
import { sideBetsOf } from "@/lib/arena";
import { playSound } from "@/lib/sound";
import type { BlackjackLiveState } from "@/lib/blackjack-live";
import {
  actBlackjackTable,
  changeBlackjackBet,
  repeatBlackjackBet,
  insureBlackjackTable,
  joinBlackjackTable,
  leaveBlackjackTable,
  readyBlackjackTable,
} from "@/app/actions/arena";
import { cn } from "@/lib/utils";
import { formatAC, usePoints } from "../points-context";
import { VoiceChat } from "./voice-chat";
import { useIdle } from "../use-idle";
import { DeckOrigin, DiscardTray, HoleCard, PlayingCard } from "./blackjack";
import { FeltBets } from "./blackjack-felt-bets";
import {
  SideBetTags,
  SidePayoutCard,
  sideBetSummary,
  type SideStakes,
} from "./blackjack-side-bets";
import { BlackjackLobby, BlackjackTables, BlackjackWatchers } from "./blackjack-tables";
import { TableChat } from "./table-chat";
import { MobileTableChat } from "./mobile-table-chat";
import { TableBrand } from './table-brand'
import { LandscapeFit } from './landscape-fit'
import {
  BJ_CARD_FLIGHT_MS,
  BJ_DEALER_STEP_MS,
  BJ_HOLE_PAUSE_MS,
  BJ_SETTLE_MS,
  bjDealDelay,
  bjDealStep,
  bjOpeningMs,
  handLabel,
  handValue,
} from "@/lib/casino";

type FeltCard = { r: number; s: number };
/** A face-down card arrives as rank 0; it never counts towards the total on screen. */
const openCards = (cards: FeltCard[]) => cards.filter((c) => c.r > 0) as Parameters<typeof handLabel>[0];

/** Follows a rising card count once the new card has had time to land, so a total never changes while the card is still in the air. */
function useLanded(count: number) {
  const [landed, setLanded] = useState(count);
  useEffect(() => {
    if (count === landed) return;
    const t = setTimeout(() => setLanded(count), count < landed ? 0 : BJ_CARD_FLIGHT_MS);
    return () => clearTimeout(t);
  }, [count, landed]);
  return Math.min(landed, count);
}

/** Opening cards of one hand that have landed (0, 1 or 2). `null` delays mean the hand was already on the table. */
function useOpeningLanded(first: number | null, second: number | null) {
  const [n, setN] = useState(first === null || second === null ? 2 : 0);
  useEffect(() => {
    if (first === null || second === null) return;
    const timers = [first, second].map((delay, i) =>
      setTimeout(() => setN((v) => Math.max(v, i + 1)), delay + BJ_CARD_FLIGHT_MS),
    );
    return () => timers.forEach(clearTimeout);
  }, [first, second]);
  return n;
}

type DealTimeline = {
  round: number | undefined;
  /** This client watched the cards come out, so the opening deal is animated card by card. */
  staged: boolean;
  /** The opening deal has landed. */
  opened: boolean;
  /** Dealer cards on the felt that are face up. */
  shown: number;
  /** The dealer has finished drawing; outcomes may be shown. */
  done: boolean;
};

/**
 * One clock for the whole table. The server answers with the finished hand in a single step, so the table
 * plays it out itself: opening deal, hole card, one dealer card at a time, and only then the outcome.
 */
function useDealTimeline(round: number | undefined, cardsOut: boolean, result: boolean, dealerTotal: number, players: number) {
  const fresh = (): DealTimeline => ({
    round,
    staged: !cardsOut,
    opened: cardsOut,
    shown: result ? dealerTotal : Math.min(dealerTotal, 1),
    done: result,
  });
  const [state, setState] = useState(fresh);
  let t = state;
  if (state.round !== round) {
    t = fresh();
    setState(t);
  }
  const { opened, done } = t;
  // The up card is face up from the opening deal, so the dealer's turn starts by turning the hole card.
  const shown = Math.max(t.shown, Math.min(dealerTotal, 1));

  useEffect(() => {
    if (!cardsOut || opened) return;
    const id = setTimeout(
      () => setState((s) => (s.round === round ? { ...s, opened: true } : s)),
      bjOpeningMs(players),
    );
    return () => clearTimeout(id);
  }, [cardsOut, opened, players, round]);

  useEffect(() => {
    if (!result || !opened || done) return;
    const drawing = shown < dealerTotal;
    const wait = !drawing
      ? BJ_CARD_FLIGHT_MS + BJ_SETTLE_MS
      : shown < 2
        ? BJ_HOLE_PAUSE_MS
        : BJ_DEALER_STEP_MS;
    const id = setTimeout(
      () =>
        setState((s) =>
          s.round !== round ? s : drawing ? { ...s, shown: shown + 1 } : { ...s, done: true },
        ),
      wait,
    );
    return () => clearTimeout(id);
  }, [result, opened, done, shown, dealerTotal, round]);

  return {
    staged: t.staged,
    opened,
    shown: result ? Math.min(shown, dealerTotal) : Math.min(dealerTotal, 1),
    done: result && done,
  };
}

function HandTotal({
  cards,
  value,
  label,
  doubled,
  hidden,
  firstMs,
  secondMs,
}: {
  cards: FeltCard[];
  value: number;
  /** Soft hands read both ways, e.g. "6/16". */
  label: string;
  doubled?: boolean;
  /** The doubled card is still face down, so the total covers the first two cards only. */
  hidden?: boolean;
  firstMs: number | null;
  secondMs: number | null;
}) {
  const opening = useOpeningLanded(firstMs, secondMs);
  const hits = useLanded(cards.length);
  const landed = opening < 2 ? Math.min(opening, cards.length) : hits;
  const settled = landed >= cards.length;
  const shownValue = settled ? label : handLabel(openCards(cards.slice(0, landed)));
  // The cards fly to the discard tray at hand end; the badge must leave with them instead of floating on the felt.
  const collecting = useContext(DiscardTray)?.on ?? false;
  if (landed === 0 || collecting) return null;
  return (
    <span
      aria-live="polite"
      className={cn(
        "absolute -right-2 -top-2 z-30 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums shadow",
        settled && value > 21 ? "bg-destructive text-primary-foreground" : "bg-foreground text-background",
      )}
    >
      {settled && value > 21 ? "Battı" : shownValue}
      {settled && hidden && " + ?"}
      {settled && doubled && " ×2"}
    </span>
  );
}

/** Counts only the dealer's face-up cards that have landed, so the total moves with the cards and never ahead of them. */
function DealerTotal({
  cards,
  hidden,
  blackjack,
}: {
  cards: { r: number; s: number }[];
  hidden: boolean;
  blackjack?: boolean;
}) {
  const landed = useLanded(cards.length);
  if (landed === 0) return null;
  const settled = landed >= cards.length;
  const open = openCards(cards.slice(0, landed));
  const value = handValue(open);
  const shown = handLabel(open);
  return (
    <span
      aria-live="polite"
      className="rounded-full bg-background/85 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-foreground"
    >
      {settled && blackjack
        ? "Krupiye Blackjack"
        : `Krupiye ${shown}${settled && !hidden && value > 21 ? " · battı" : ""}${hidden ? " · 1 kapalı" : ""}`}
    </span>
  );
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());
type Seat = NonNullable<BlackjackLiveState["seats"][number]>;

const RESULT_LABEL: Record<string, string> = {
  blackjack: "Blackjack!",
  win: "Kazandı",
  push: "Berabere",
  loss: "Kaybetti",
  surrender: "Teslim",
};
/** Net gain for the whole seat (hands, insurance and side bets); null until the hand is revealed. */
const seatNet = (seat: Seat) => seat.breakdown?.net ?? null;
const signed = (n: number) => (n > 0 ? `+${formatAC(n)}` : n < 0 ? `-${formatAC(-n)}` : "±0");

/** Main-hand verdict, independent of side bets, so a won hand never reads as "Kaybettin". */
function mainVerdict(seat: Seat) {
  if (seat.surrendered) return "Teslim oldun";
  const main = seat.breakdown?.main ?? 0;
  if (!seat.split && seat.hands[0]?.result === "blackjack") return "Blackjack!";
  return main > 0 ? "Eli kazandın!" : main < 0 ? "Eli kaybettin" : "Berabere";
}

/** Line-by-line result so players can see where the net came from. */
function Breakdown({ seat }: { seat: Seat }) {
  const b = seat.breakdown;
  if (!b) return null;
  const lines = [
    { label: seat.split ? "Eller (ayrılmış)" : "Ana el", v: b.main as number | null },
    { label: seat.natural ? "Eşit para" : "Sigorta", v: b.insurance },
    { label: "Mükemmel Çift", v: b.pairs },
    { label: "21+3", v: b.t213 },
  ].filter((l) => l.v !== null) as { label: string; v: number }[];
  return (
    <dl className="flex w-full max-w-xs flex-col gap-1 rounded-xl border border-primary/20 bg-background/60 px-3 py-2 text-xs">
      {lines.map((l) => (
        <div key={l.label} className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">{l.label}</dt>
          <dd className={cn("font-bold tabular-nums", l.v > 0 ? "text-primary" : l.v < 0 ? "text-destructive" : "text-foreground")}>
            {signed(l.v)}
          </dd>
        </div>
      ))}
      <div className="mt-0.5 flex items-center justify-between gap-3 border-t border-primary/15 pt-1">
        <dt className="font-bold text-foreground">Net</dt>
        <dd className={cn("font-black tabular-nums", b.net > 0 ? "text-primary" : b.net < 0 ? "text-destructive" : "text-foreground")}>
          {signed(b.net)}
        </dd>
      </div>
    </dl>
  );
}

function ResultBanner({ seats }: { seats: (Seat | null)[] }) {
  const played = seats.filter((s): s is Seat => !!s && s.breakdown !== null);
  if (played.length === 0) return null;
  const me = played.find((s) => s.mine);
  const base =
    "bj-strip flex w-full max-w-md flex-wrap items-center justify-center gap-x-3 gap-y-0.5 rounded-2xl border-2 px-4 py-2 text-center shadow-lg";

  if (me) {
    const net = seatNet(me)!;
    const main = me.breakdown!.main;
    const sides = net - main;
    const tone =
      net > 0
        ? "border-primary bg-background/95 shadow-primary/40"
        : net < 0
          ? "border-destructive bg-background/95"
          : "border-primary/40 bg-background/95";
    return (
      <div role="status" className={cn(base, tone)}>
        <span
          className={cn(
            "font-display text-lg font-black uppercase tracking-wide sm:text-2xl",
            main > 0 ? "text-primary" : main < 0 ? "text-destructive" : "text-foreground",
          )}
        >
          {mainVerdict(me)}
        </span>
        <span className="text-base font-black tabular-nums text-foreground sm:text-xl">
          Net {signed(net)}
        </span>
        {sides !== 0 && (
          <span className="text-[11px] font-semibold tabular-nums text-muted-foreground sm:text-xs">
            El {signed(main)} · Ek bahisler {signed(sides)}
          </span>
        )}
      </div>
    );
  }

  const winners = played.filter((s) => seatNet(s)! > 0);
  const losers = played.filter((s) => seatNet(s)! < 0).length;
  const top = winners.sort((a, b) => seatNet(b)! - seatNet(a)!)[0];
  return (
    <div role="status" className={cn(base, "border-primary/60 bg-background/95")}>
      <span className="font-display text-base font-black uppercase tracking-wide text-primary sm:text-xl">
        El bitti
      </span>
      <span className="text-xs font-bold text-foreground sm:text-sm">
        {winners.length} kazanan · {losers} kaybeden
      </span>
      {top && (
        <span className="text-xs font-bold tabular-nums text-primary sm:text-sm">
          {top.name} +{formatAC(seatNet(top)!)}
        </span>
      )}
    </div>
  );
}

/**
 * Server time, ticking locally between polls. It wakes only when the countdown's
 * whole second changes (re-rendering the full table four times a second heated phones).
 */
function useServerNow(serverNow: number | undefined, endsAt?: number | null) {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (serverNow) setOffset(serverNow - Date.now());
  }, [serverNow]);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      const left = endsAt ? endsAt - (at + offset) : 0;
      timer = setTimeout(tick, left > 0 ? (left % 1000) + 20 : 1000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [endsAt, offset]);
  return now === null ? null : now + offset;
}

function dealerLine(
  phase: string,
  seated: number,
  secondsLeft: number,
  dealerValue: number,
  dealerBlackjack = false,
  opened = true,
  turnSeat: number | null = null,
) {
  if (!opened && phase !== "waiting" && phase !== "bet") return "Kartları desteden dağıtıyorum...";
  if (phase === "insurance")
    return `Açık kartım As. Sigorta ister misin? ${secondsLeft} saniye, sonra kapalı karta bakıyorum.`;
  if (phase === "result" && dealerBlackjack)
    return "Krupiye blackjack yaptı. Sigortalılar 2:1 alır, kimse kart çekmeden el bitti.";
  if (phase === "waiting")
    return "Masa boş kanka. Boş koltuğa otur, çipini koy, kartları hemen dağıtayım!";
  if (phase === "bet")
    return seated > 1
      ? `Bahisler açık, ${secondsLeft} saniye. Çipler konup herkes "Dağıt" derse hemen başlarım.`
      : `Bahisler açık, ${secondsLeft} saniye. Çipini koy, beklemek istemezsen "Hemen dağıt" de.`;
  if (phase === "play")
    return turnSeat
      ? `Sıra Koltuk ${turnSeat}'te. Kart mı, dur mu? ${secondsLeft} saniye.`
      : `Kartlar dağıtıldı. Kart mı, dur mu? ${secondsLeft} saniye.`;
  if (phase === "reveal") return "Kapalı kartımı açıyorum, gerekirse kart çekiyorum...";
  return dealerValue > 21
    ? `Krupiye ${dealerValue} ile battı! Masada kalan herkes kazandı.`
    : `Krupiye ${dealerValue}. Ödemeler yapılıyor.`;
}

/**
 * Seat centres along the wide table arc (sm and up), as % of the table box.
 * Seats are numbered the way a real table is: seat 1 sits at the far right, on the dealer's left, and the numbers run right to left.
 */
const SEAT_POS: [number, number][] = [
  [91, 47],
  [78, 75],
  [60, 86],
  [40, 86],
  [22, 75],
  [9, 47],
];

const WIDE_QUERY = "(min-width: 640px)";
/** True when the table uses the wide arc (`sm:` and up), matching the CSS that places the seats. */
function useWideTable() {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(WIDE_QUERY);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
}

/** Seat index drawn bottom-centre on a phone for someone who has not sat down yet; it puts seat 1 on the right edge so the table still reads right to left. */
const MOBILE_GUEST_ANCHOR = 2;

/**
 * Mobile slots by offset from the player's own seat, so on a phone you always sit bottom-centre
 * and the other five seats wrap around you towards the dealer, higher numbers to your left.
 */
const MOBILE_SLOTS: [number, number][] = [
  [50, 80],
  [23, 73],
  [12, 46],
  [17, 20],
  [88, 46],
  [77, 73],
];

/** On phones the decision buttons dock just above the bottom nav so the thumb never has to hunt for them. */
const MOBILE_BAR =
  "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-sm:z-40 max-sm:border-t max-sm:border-primary/40 max-sm:bg-background/95 max-sm:px-3 max-sm:py-3 max-sm:shadow-[0_-12px_30px_-10px_rgb(0_0_0/0.6)] max-sm:backdrop-blur-md";

function SeatPod({
  index,
  anchor,
  seat,
  phase,
  selectable = false,
  selected = false,
  onSelect,
  revealed,
  opened,
  deal,
}: {
  index: number;
  anchor: number;
  seat: Seat | null;
  phase: string;
  /** The opening deal has landed; side bet outcomes stay hidden until then. */
  opened: boolean;
  /** Outcomes stay hidden until the dealer has finished drawing on screen. */
  revealed: boolean;
  /** Delays of this seat's two opening cards; null when the hand was already on the table. */
  deal: [number, number] | null;
  selectable?: boolean;
  selected?: boolean;
  onSelect?: (seat: number) => void;
}) {
  const pos = SEAT_POS[index];
  const mobile = MOBILE_SLOTS[(index - anchor + 6) % 6];
  const style = {
    "--mx": `${mobile[0]}%`,
    "--my": `${mobile[1]}%`,
    "--dx": `${pos[0]}%`,
    "--dy": `${pos[1]}%`,
  } as React.CSSProperties;
  const place =
    "absolute left-(--mx) top-(--my) -translate-x-1/2 -translate-y-1/2 sm:left-(--dx) sm:top-(--dy)";

  if (!seat) {
    const ring = (
      <span
        className={cn(
          "relative flex size-9 items-center justify-center rounded-full border-2 border-dashed border-primary/35 bg-background/30 transition-all duration-200 sm:size-12",
          selectable &&
            "group-hover:scale-110 group-hover:border-primary/80 group-hover:bg-primary/15",
          selected &&
            "scale-110 border-solid border-primary bg-primary text-primary-foreground shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_30%,transparent),0_0_24px_color-mix(in_oklch,var(--primary)_55%,transparent)]",
        )}
      >
        {selected && (
          <span
            className="absolute inset-0 animate-ping rounded-full border-2 border-primary/60"
            aria-hidden="true"
          />
        )}
        {selected ? (
          <Check className="size-4 sm:size-5" aria-hidden="true" />
        ) : (
          <Armchair
            className={cn(
              "size-4 text-primary/60",
              selectable && "group-hover:text-primary",
            )}
            aria-hidden="true"
          />
        )}
      </span>
    );
    const label = (
      <span
        className={cn(
          "whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors",
          selected
            ? "bg-primary text-primary-foreground"
            : "bg-background/50 text-muted-foreground",
          selectable && !selected && "group-hover:text-foreground",
        )}
      >
        {selected ? "Senin yerin" : `Koltuk ${index + 1}`}
      </span>
    );
    if (!selectable) {
      return (
        <div
          style={style}
          aria-hidden="true"
          className={cn(
            place,
            "size-6 rounded-full border border-dashed border-primary/20 sm:size-8",
          )}
        />
      );
    }
    return (
      <button
        type="button"
        style={style}
        onClick={() => onSelect?.(index + 1)}
        aria-pressed={selected}
        aria-label={`Koltuk ${index + 1}${selected ? ", seçili" : ", boş, seçmek için dokun"}`}
        className={cn(
          place,
          "group z-10 flex cursor-pointer flex-col items-center gap-1 rounded-2xl p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-primary",
        )}
      >
        {ring}
        {label}
      </button>
    );
  }

  const net = revealed ? seatNet(seat) : null;
  const win = net !== null && net > 0;
  const lose = net !== null && net < 0;
  const acting = phase === "play" && seat.turn;
  const opening = seat.split ? null : deal;
  return (
    <div
      style={style}
      className={cn(
        place,
        "flex w-20 flex-col items-center gap-1 sm:w-28",
        seat.mine && "z-10",
      )}
    >
      {net !== null && net !== 0 && (
        <span
          aria-hidden="true"
          className={cn(
            "bj-float-up pointer-events-none absolute -top-5 left-1/2 z-20 whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-black tabular-nums shadow-lg",
            win
              ? "bg-primary text-primary-foreground"
              : "bg-destructive text-primary-foreground",
          )}
        >
          {win ? "+" : "-"}
          {formatAC(Math.abs(net))}
        </span>
      )}
      <div
        className={cn(
          "flex min-h-12 justify-center gap-3 transition-[opacity,filter] duration-500 sm:min-h-14",
          lose && "bj-lose-shake opacity-45 grayscale",
          seat.surrendered && "opacity-45 grayscale",
        )}
      >
        {seat.hands.map((h, k) => (
          <CardStack
            key={k}
            hand={h}
            label={seat.split ? `${k + 1}. el, ${h.label}` : undefined}
            medium={seat.mine && !seat.split}
            ring={h.active && seat.split}
            dim={seat.split && !h.active && phase === "play"}
            opening={opening}
          />
        ))}
      </div>
      <div
        className={cn(
          "relative z-40 flex w-full items-center gap-1.5 rounded-full border bg-background/90 py-1 pl-1 pr-2 shadow-lg",
          seat.mine
            ? "border-primary ring-2 ring-primary/40"
            : "border-primary/25",
          acting && "bj-seat-active",
          win && "bj-win-glow border-primary",
          lose && "border-destructive/70",
        )}
      >
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold uppercase",
            seat.mine
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-foreground",
          )}
          aria-hidden="true"
        >
          {seat.name.charAt(0)}
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-[11px] font-bold text-foreground">
            {seat.mine ? "Sen" : seat.name}
          </span>
          <span className="text-[10px] font-bold tabular-nums text-primary">
            Ana {formatAC(seat.bet)}
          </span>
        </span>
      </div>
      <SideBetTags side={opened ? seat.side : { ...seat.side, settled: false }} mine={seat.mine} />
      {seat.insurance > 0 && phase !== "result" && (
        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none text-foreground">
          Sigortalı {formatAC(seat.insurance)}
        </span>
      )}
      {revealed && seat.breakdown ? (
        <span
          className={cn(
            "pop-in whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black uppercase tabular-nums shadow",
            win
              ? "bg-primary text-primary-foreground"
              : lose
                ? "bg-destructive text-primary-foreground"
                : "bg-secondary text-foreground",
          )}
        >
          {seat.split
            ? seat.hands.map((h) => RESULT_LABEL[h.result ?? "push"]).join(" / ")
            : RESULT_LABEL[seat.hands[0]?.result ?? "push"]}
          {net !== null && net !== 0 && ` ${signed(net)}`}
        </span>
      ) : phase === "insurance" ? (
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
          {seat.insDecided ? "Karar verdi" : "Düşünüyor"}
        </span>
      ) : phase === "play" && seat.turn ? (
        <span className="rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wider text-primary-foreground">
          Sırada
        </span>
      ) : phase === "play" && seat.done && !seat.sittingOut ? (
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
          {seat.surrendered ? "Teslim oldu" : "Durdu"}
        </span>
      ) : seat.sittingOut && phase !== "bet" && phase !== "waiting" ? (
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Bu eli izliyor</span>
      ) : null}
    </div>
  );
}

type SeatHand = Seat["hands"][number];

/**
 * Cards of one hand piled the way a dealer lays them: each new card sits up and to the right of the last,
 * leaving the corner index of every card underneath readable. A doubled card goes in sideways across the
 * top-left of the second card, face down when it was a face-down double.
 */
function CardStack({
  hand,
  label,
  medium,
  ring,
  dim,
  opening,
}: {
  hand: SeatHand;
  label?: string;
  medium: boolean;
  ring: boolean;
  dim: boolean;
  opening: [number, number] | null;
}) {
  const sideways = hand.doubled && hand.cards.length === 3;
  // A face-down double always lands closed and turns over where it lies. When the dealer has already
  // revealed it by the time it reaches the screen (lone player), it still stays closed for a moment first.
  const closedDouble = sideways && hand.faceDown;
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!closedDouble || hand.hidden || opened) return;
    const t = setTimeout(() => setOpened(true), 900);
    return () => clearTimeout(t);
  }, [closedDouble, hand.hidden, opened]);
  const upright = sideways ? 2 : hand.cards.length;
  const steps = Math.max(0, upright - 1);
  // Long hands fan tighter so a 5-6 card hand stays on the felt on phones and in landscape.
  const dx = upright > 4 ? 0.22 : upright > 3 ? 0.28 : 0.4;
  const dy = upright > 4 ? 0.06 : upright > 3 ? 0.1 : 0.22;
  return (
    <div
      aria-label={label}
      className={cn(
        "relative shrink-0 rounded-lg transition-opacity",
        medium
          ? "[--ch:3.5rem] [--cw:2.5rem] sm:[--ch:5rem] sm:[--cw:3.5rem]"
          : "[--ch:3rem] [--cw:2.15rem] sm:[--ch:4rem] sm:[--cw:2.75rem]",
        ring && "ring-2 ring-primary ring-offset-2 ring-offset-transparent",
        dim && "opacity-70",
      )}
      style={{
        width: `calc(var(--cw) + ${steps} * var(--cw) * ${dx})`,
        height: sideways ? "calc(var(--ch) * 1.45)" : `calc(var(--ch) + ${steps} * var(--ch) * ${dy})`,
      }}
    >
      {hand.cards.map((c, i) => {
        const turned = sideways && i === 2;
        const hidden = c.r === 0 || (turned && closedDouble && !opened);
        // The sideways card sits in a box turned 90°, so its flight from the deck is turned back the other way.
        const anim = turned ? (closedDouble && opened ? "bj-card-flip" : "bj-shoe-deal-side") : "bj-shoe-deal";
        const card = (
          <PlayingCard
            card={hidden ? undefined : c}
            hidden={hidden}
            index={i}
            anim={anim}
            delayMs={opening && i < 2 ? opening[i] : 0}
            small={!medium}
            medium={medium}
          />
        );
        if (turned) {
          return (
            <div
              key="doubled"
              className="absolute z-10 rotate-90"
              style={{ left: "calc(var(--cw) * 0.22)", bottom: "calc(var(--ch) * 0.42)" }}
            >
              {card}
            </div>
          );
        }
        return (
          <div
            key={`${i}-${c.r}-${c.s}`}
            className="absolute"
            style={{ left: `calc(${i} * var(--cw) * ${dx})`, bottom: `calc(${i} * var(--ch) * ${dy})`, zIndex: i }}
          >
            {card}
          </div>
        );
      })}
      <HandTotal
        cards={hand.cards}
        value={hand.value}
        label={hand.label}
        doubled={hand.doubled}
        hidden={hand.hidden}
        firstMs={opening ? opening[0] : null}
        secondMs={opening ? opening[1] : null}
      />
    </div>
  );
}

export function BlackjackLive({ settings }: { settings: ArenaGameSettings }) {
  const { member, setBalance, requireLogin, points } = usePoints();
  const idle = useIdle();
  const [seatedHere, setSeatedHere] = useState(false);
  const [viewTable, setViewTable] = useState<number | null>(null);
  const [entered, setEntered] = useState(false);
  function enterTable(no: number) {
    setViewTable(no);
    setEntered(true);
    setNotice("");
    setError("");
  }
  // Poll quickly only while this viewer is in a hand; spectators and idle tabs poll slowly.
  const { data, mutate } = useSWR<BlackjackLiveState>(
    viewTable ? `/api/blackjack?masa=${viewTable}` : "/api/blackjack",
    fetcher,
    {
      refreshInterval: idle ? 30000 : seatedHere ? 2500 : 4000,
      keepPreviousData: true,
    },
  );
  const now = useServerNow(data?.serverNow, data?.phaseEndsAt);
  const [bet, setBet] = useState(settings.bets[0] ?? 25);
  const [side, setSide] = useState<SideStakes>({ pairs: 0, t213: 0 });
  const totalBet = bet + side.pairs + side.t213;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const serverPhase = data?.phase ?? "waiting";
  const dealerTotal = data?.dealer?.length ?? 0;
  const seats = data?.seats ?? Array.from({ length: 6 }, () => null);
  const me = seats.find((s) => s?.mine) ?? null;
  const seated = seats.filter(Boolean).length;
  const wide = useWideTable();
  const cardsOut = dealerTotal > 0;
  const timeline = useDealTimeline(data?.roundId, cardsOut, serverPhase === "result", dealerTotal, seated);
  const { opened, staged } = timeline;
  const dealerShown = timeline.shown;
  const holeDown = cardsOut && dealerShown < 2;
  // Outcomes wait until the dealer has actually drawn every card on screen.
  const revealed = timeline.done;
  const phase = serverPhase === "result" && !revealed ? "reveal" : serverPhase;
  const deckRef = useRef<HTMLDivElement>(null);
  const msLeft =
    data?.phaseEndsAt && now ? Math.max(0, data.phaseEndsAt - now) : 0;
  const secondsLeft = Math.ceil(msLeft / 1000);
  const progress = data?.phaseTotal ? Math.min(1, msLeft / data.phaseTotal) : 0;
  const myTurn = phase === "play" && opened && me && me.turn;
  const turnSeat = phase === "play" && opened ? (seats.find((s) => s?.turn)?.seat ?? null) : null;
  const [pickedSeat, setPickedSeat] = useState<number | null>(null);
  // Seated players can move to another empty seat while bets are open.
  const canPick = (!me || !me.leaving) && (phase === "waiting" || phase === "bet");
  const chosenSeat =
    canPick && pickedSeat !== null && !seats[pickedSeat - 1] ? pickedSeat : null;
  const discardRef = useRef<HTMLDivElement>(null);
  const [collecting, setCollecting] = useState(false);
  useEffect(() => {
    if (serverPhase !== "result" || !revealed) return setCollecting(false);
    const t = setTimeout(() => setCollecting(true), 2600);
    return () => clearTimeout(t);
  }, [serverPhase, revealed, data?.roundId]);

  // Tapping an empty seat sits down at once; chips go on the felt afterwards.
  function pickSeat(n: number) {
    setError("");
    setPickedSeat(n);
    void join(false, n);
  }

  useEffect(() => {
    setSeatedHere(!!me && !me.leaving);
  }, [me]);

  // When the countdown runs out, ask the server for the next phase instead of waiting for the next poll.
  const askedFor = useRef<number | null>(null);
  useEffect(() => {
    if (
      !data?.phaseEndsAt ||
      msLeft > 0 ||
      askedFor.current === data.phaseEndsAt
    )
      return;
    askedFor.current = data.phaseEndsAt;
    const t = setTimeout(() => mutate(), 300);
    return () => clearTimeout(t);
  }, [data?.phaseEndsAt, msLeft, mutate]);

  const lastPhase = useRef(phase);
  useEffect(() => {
    if (lastPhase.current !== phase) {
      lastPhase.current = phase;
      setError("");
      if (phase === "bet") playSound("turn");
      if (phase === "result" && me) {
        const net = seatNet(me);
        if (net !== null) playSound(net > 0 ? "win" : net < 0 ? "lose" : "tick");
      }
    }
  }, [phase, me]);

  // One soft "fwip" per card that lands on the felt, spaced like a real deal.
  const cardCount =
    (cardsOut ? 2 : 0) +
    Math.max(0, dealerShown - 2) +
    seats.reduce((n, s) => n + (s?.hands ?? []).reduce((m, h) => m + h.cards.length, 0), 0);
  const dealStep = bjDealStep(seated);
  const lastCount = useRef<{ round: unknown; n: number } | null>(null);
  useEffect(() => {
    const round = data?.roundId;
    const prev = lastCount.current;
    lastCount.current = { round, n: cardCount };
    if (!prev || prev.round !== round || cardCount <= prev.n) return;
    const fresh = cardCount - prev.n;
    // The opening deal ticks in step with the cards; a single hit sounds at once.
    const timers = Array.from({ length: Math.min(fresh, 14) }, (_, i) =>
      setTimeout(() => playSound("card"), i * (prev.n === 0 && staged ? dealStep : 150)),
    );
    return () => timers.forEach(clearTimeout);
  }, [cardCount, data?.roundId, dealStep, staged]);

  useEffect(() => {
    if (typeof data?.balance === "number" && phase === "result")
      setBalance(data.balance);
  }, [data?.balance, phase, setBalance]);

  async function dealNow() {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await readyBlackjackTable();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    mutate();
  }

  const [notice, setNotice] = useState("");
  const [queued, setQueued] = useState<number | null>(null);

  async function join(fresh = false, seatNo: number | null = null) {
    if (busy || !requireLogin()) return;
    setBusy(true);
    setError("");
    setNotice("");
    const res = await joinBlackjackTable(
      0,
      fresh ? null : (data?.tableNo ?? null),
      { pairs: 0, t213: 0 },
      fresh ? null : (seatNo ?? chosenSeat),
      fresh,
    );
    setBusy(false);
    if (!res.ok) {
      setPickedSeat(null);
      setQueued(null);
      mutate();
      return setError(res.error);
    }
    setPickedSeat(null);
    setBalance(res.balance);
    setViewTable(res.tableNo);
    setEntered(true);
    setQueued(res.seated ? null : res.tableNo);
    if (!res.seated)
      setNotice(
        `Masa ${res.tableNo} şu an el oynuyor. El biter bitmez seni bu masaya oturtacağım, o zamana kadar izleyebilirsin.`,
      );
    else if (fresh)
      setNotice(
        `Masa ${res.tableNo} senin masan. Kankalar masalar listesinden gelip oturabilir.`,
      );
    else if (data && res.tableNo !== data.tableNo)
      setNotice(
        `Masa ${data.tableNo} doluydu, seni Masa ${res.tableNo}'e oturttuk.`,
      );
    mutate();
  }

  // A seat asked for while the table was mid-hand is taken as soon as that table opens for bets, once per hand.
  const queueTried = useRef("");
  useEffect(() => {
    if (queued === null) return;
    if (me) return setQueued(null);
    // The table on screen may still be the previous one for a moment after a move; only the awaited table counts.
    if (!data || data.tableNo !== queued || busy || (phase !== "bet" && phase !== "waiting")) return;
    const attempt = `${data.roundId}:${phase}`;
    if (queueTried.current === attempt) return;
    queueTried.current = attempt;
    void join();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, phase, data?.tableNo, data?.roundId, Boolean(me), busy]);

  async function leave() {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await leaveBlackjackTable();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setBalance(res.balance);
    setNotice(
      res.left
        ? "Masadan kalktın, bahsin iade edildi."
        : "Bu el bitince masadan kalkacaksın. Elin normal şekilde sonuçlanır.",
    );
    mutate();
  }

  async function changeBet(b: number, s?: SideStakes) {
    if (busy || !me) return;
    if (b === me.baseBet && (!s || (s.pairs === me.side.pairs && s.t213 === me.side.t213))) return;
    setBusy(true);
    setError("");
    const res = await changeBlackjackBet(b, s);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setBet(b);
    if (s) setSide(s);
    setBalance(res.balance);
    mutate();
  }

  async function repeatBet() {
    if (busy || !me) return;
    setBusy(true);
    setError("");
    const res = await repeatBlackjackBet();
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setBalance(res.balance);
    mutate();
  }

  async function insure(take: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await insureBlackjackTable(take);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    playSound("tick");
    setBalance(res.balance);
    mutate();
  }

  async function act(a: "hit" | "stand" | "double" | "facedown" | "split" | "surrender") {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await actBlackjackTable(a);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    playSound(a === "stand" ? "tick" : "card");
    setBalance(res.balance);
    mutate();
  }

  if (now === null || !data || !Array.isArray(data.seats)) {
    return (
      <div className="felt-table flex min-h-96 items-center justify-center rounded-3xl border border-primary/30">
        <Loader2
          className="size-6 animate-spin text-muted-foreground"
          aria-label="Masa yükleniyor"
        />
      </div>
    );
  }

  if (!me && !entered) {
    return (
      <BlackjackLobby
        tables={data.tables}
        busy={busy}
        openLabel="Kendi masanı aç"
        onPick={enterTable}
        onOpen={() => join(true)}
        message={error}
      />
    );
  }

  const dealer = data.dealer;
  // The deal runs right to left across the screen. On a phone the table turns so your seat sits bottom-centre,
  // so seat numbers alone would make the cards jump sides; order by where each seat is actually drawn.
  const anchor = me ? me.seat - 1 : MOBILE_GUEST_ANCHOR;
  const screenX = (index: number) => (wide ? SEAT_POS[index][0] : MOBILE_SLOTS[(index - anchor + 6) % 6][0]);
  const order = new Map(
    seats
      .filter((s): s is Seat => !!s)
      .sort((a, b) => screenX(b.seat - 1) - screenX(a.seat - 1))
      .map((s, k) => [s.seat, k]),
  );
  /** Opening delays for one seat, or for the dealer when `at` is the number of players. */
  const openingOf = (at: number): [number, number] | null =>
    staged ? [bjDealDelay(at, 0, seated), bjDealDelay(at, 1, seated)] : null;
  const dealerDeal = openingOf(seated);
  const phaseLabel =
    phase === "waiting"
      ? "Oyuncu bekleniyor"
      : phase === "bet"
        ? `Bahis · ${secondsLeft} sn`
        : phase === "insurance"
          ? `Sigorta · ${secondsLeft} sn`
          : phase === "play"
          ? `Oyun · ${secondsLeft} sn`
          : phase === "reveal"
            ? "Krupiye"
            : "Sonuç";

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem] rail-narrow:grid-cols-[minmax(0,1fr)]">
      <LandscapeFit label="Canlı Blackjack">
      <DeckOrigin.Provider value={deckRef}>
      <DiscardTray.Provider value={{ ref: discardRef, on: collecting }}>
      <section
        className="relative flex flex-col overflow-hidden rounded-3xl border border-primary/30 bg-[color-mix(in_oklch,var(--wood)_80%,var(--background))] p-2 sm:p-3"
        aria-label="Canlı blackjack masası"
      >
        <div data-ls-main className="flex flex-col gap-2 px-1 pb-2 pt-1 sm:gap-3 sm:px-2 sm:pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!me && (
              <button
                type="button"
                onClick={() => setEntered(false)}
                className="flex items-center gap-1 rounded-full border border-primary/40 bg-background/70 px-3 py-1 text-xs font-bold uppercase text-foreground hover:border-primary"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Masalar
              </button>
            )}
            <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
              Masa {data.tableNo} · El #{data.roundId % 10000}
            </span>
            {!me && (
              <span className="flex items-center gap-1 rounded-full border border-primary/30 bg-background/60 px-2.5 py-1 text-[11px] font-bold uppercase text-muted-foreground">
                <Eye className="size-3.5" aria-hidden="true" />
                İzleyici · {data.watchers.length}
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              <VoiceChat key={`v-${data.tableNo}`} roomId={`blackjack-masa-${data.tableNo}`} />
              <MobileTableChat key={`m-${data.tableNo}`} tableId={`blackjack-masa-${data.tableNo}`} />
              <span className="rounded-full border border-primary/40 bg-background/70 px-3 py-1 text-xs font-bold tabular-nums text-foreground">
                {phaseLabel}
              </span>
            </div>
          </div>

          <p
            aria-live="polite"
            className="rounded-xl border border-primary/30 bg-background/70 px-3 py-1.5 text-center text-xs font-semibold text-foreground sm:py-2 sm:text-sm"
          >
            {dealerLine(phase, seated, secondsLeft, data.dealerValue, data.dealerBlackjack, opened, turnSeat)}
          </p>

          <div className="mx-auto w-full rounded-t-[2.5rem] rounded-b-[9rem] bg-wood p-2 shadow-[inset_0_2px_0_rgb(255_255_255/0.08),0_18px_40px_-12px_rgb(0_0_0/0.7)] sm:rounded-[999px] sm:p-3.5">
            <div className="felt-table relative mx-auto aspect-[4/5] w-full rounded-t-[2rem] rounded-b-[8.5rem] border-2 border-primary/40 sm:aspect-[16/9] sm:rounded-[999px]">
              <TableBrand corners={false} jako={false} />
              <div
                className="pointer-events-none absolute right-[9%] top-[13%] flex flex-col items-center gap-0.5 sm:right-[14%] sm:top-[9%]"
                aria-hidden="true"
              >
                <div className="bj-shoe">
                  <div className="bj-shoe-body" />
                  <div ref={deckRef} className="bj-shoe-card" />
                  <div className="bj-shoe-mouth" />
                </div>
              </div>
              <div
                className="pointer-events-none absolute left-[9%] top-[13%] sm:left-[14%] sm:top-[9%]"
                aria-hidden="true"
              >
                <div ref={discardRef} className="bj-discard">
                  <div className="bj-discard-card" />
                </div>
              </div>
              <div
                className="pointer-events-none absolute inset-3 rounded-t-[1.5rem] rounded-b-[7.5rem] border border-primary/15 sm:inset-5 sm:rounded-[999px]"
                aria-hidden="true"
              />

              <div className="absolute left-1/2 top-[5%] flex -translate-x-1/2 flex-col items-center gap-1 sm:top-[4%] sm:gap-1.5">
                <div className="relative size-9 overflow-hidden rounded-full border-2 border-primary/70 bg-background shadow-lg sm:size-14">
                  <Image
                    src="/images/mascots/jako-dealer.png"
                    alt="Krupiye Jako"
                    fill
                    sizes="56px"
                    className="object-cover object-top"
                    priority
                  />
                </div>
                <div className="flex min-h-16 justify-center -space-x-3 sm:min-h-20 sm:-space-x-2">
                  {cardsOut && (
                    <PlayingCard
                      key={`d-${data.roundId}-0`}
                      card={dealer[0]}
                      anim="bj-shoe-deal"
                      delayMs={dealerDeal ? dealerDeal[0] : 0}
                      medium
                    />
                  )}
                  {cardsOut && (
                    <HoleCard
                      key={`d-${data.roundId}-1`}
                      card={dealer[1]}
                      hidden={holeDown}
                      delayMs={dealerDeal ? dealerDeal[1] : 0}
                      medium
                    />
                  )}
                  {dealer.slice(2, dealerShown).map((c, i) => (
                    <PlayingCard
                      key={`d-${data.roundId}-${i + 2}`}
                      card={c}
                      anim="bj-shoe-deal"
                      delayMs={0}
                      medium
                    />
                  ))}
                </div>
                {cardsOut && opened && (
                  <DealerTotal
                    key={data.roundId}
                    cards={dealer.slice(0, dealerShown)}
                    hidden={holeDown}
                    blackjack={revealed && data.dealerBlackjack}
                  />
                )}
              </div>

              <div
                className={cn(
                  "pointer-events-none absolute left-1/2 top-[47%] flex w-[44%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-center transition-opacity sm:top-[50%] sm:w-[34%]",
                  phase !== "bet" && phase !== "waiting" && "opacity-0",
                )}
              >
                <span className="font-display text-sm font-bold uppercase tracking-[0.25em] text-primary/30 sm:text-lg">
                  Al Kanka
                </span>
                <span className="text-pretty text-[9px] font-bold uppercase leading-relaxed tracking-[0.15em] text-primary/70 sm:text-[10px]">
                  Blackjack 3:2 öder · Krupiye 17’de durur · Sigorta 2:1
                </span>
              </div>

              {seats.map((s, i) => (
                <SeatPod
                  key={i}
                  index={i}
                  anchor={me ? me.seat - 1 : MOBILE_GUEST_ANCHOR}
                  seat={s}
                  phase={phase}
                  revealed={revealed}
                  opened={opened}
                  deal={s ? openingOf(order.get(s.seat) ?? 0) : null}
                  selectable={canPick}
                  selected={chosenSeat === i + 1}
                  onSelect={pickSeat}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="h-1 bg-background/60" aria-hidden="true">
          <div
            className="h-full bg-primary transition-[width] duration-1000 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
        </div>

        <div className="flex min-h-44 flex-col items-center gap-2 px-2 pb-2 pt-3 sm:gap-3 sm:pt-4">
          {phase === "result" && (
            <ResultBanner key={data.roundId} seats={seats} />
          )}
          {me && !opened && (phase === "insurance" || phase === "play") ? (
            <p className="text-center text-sm text-muted-foreground">Kartlar desteden dağıtılıyor...</p>
          ) : phase === "insurance" && me ? (
            me.can.insure ? (
              <div className={cn("flex flex-col items-center gap-2", MOBILE_BAR)}>
                <p className="text-center text-sm font-semibold text-foreground">
                  {me.natural
                    ? `Blackjack'in var! Eşit para alırsan krupiye ne açarsa açsın ${formatAC(me.baseBet)} kazanırsın.`
                    : `Krupiyenin açık kartı As. Sigorta ${formatAC(Math.floor(me.baseBet / 2))}, krupiye blackjack yaparsa 2:1 öder.`}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    disabled={busy || points < Math.floor(me.baseBet / 2)}
                    onClick={() => insure(true)}
                    className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50"
                  >
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    {me.natural ? "Eşit para al" : `Sigorta al · ${formatAC(Math.floor(me.baseBet / 2))}`}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => insure(false)}
                    className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50"
                  >
                    {me.natural ? "Hayır, oyna" : "Sigorta yok"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-center text-sm text-muted-foreground">
                Kararın alındı. Diğer oyuncular bekleniyor, sonra krupiye kapalı karta bakacak.
                {me && sideBetSummary(me.side) ? ` ${sideBetSummary(me.side)}` : ""}
              </p>
            )
          ) : myTurn ? (
            <div className={cn("flex flex-col items-center gap-2", MOBILE_BAR)}>
              {sideBetSummary(me.side) && (
                <p role="status" className="text-center text-xs font-semibold leading-relaxed text-foreground text-pretty">
                  {sideBetSummary(me.side)}
                </p>
              )}
              {me.split && (
                <p className="text-center text-xs font-bold uppercase tracking-wide text-primary">
                  {me.hands.findIndex((h) => h.active) + 1}. eli oynuyorsun
                </p>
              )}
            <div className="flex w-full flex-wrap justify-center gap-2 max-sm:[&>button]:grow max-sm:[&>button]:basis-[calc(50%-0.25rem)] max-sm:[&>button]:justify-center">
              <button
                disabled={busy}
                onClick={() => act("hit")}
                className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50"
              >
                <Plus className="size-4" aria-hidden="true" /> Kart çek
              </button>
              <button
                disabled={busy}
                onClick={() => act("stand")}
                className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50"
              >
                <Hand className="size-4" aria-hidden="true" /> Dur
              </button>
              {me.can.double && points >= me.baseBet && (
                <button
                  disabled={busy}
                  onClick={() => act("double")}
                  className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50"
                >
                  <Layers className="size-4" aria-hidden="true" /> İkiye katla
                </button>
              )}
              {me.can.double && points >= me.baseBet && (
                <button
                  disabled={busy}
                  onClick={() => act("facedown")}
                  title="Bahsin ikiye katlanır, tek kart kapalı gelir ve el sonunda açılır"
                  className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50"
                >
                  <EyeOff className="size-4" aria-hidden="true" /> Kapalı katla
                </button>
              )}
              {me.can.split && points >= me.baseBet && (
                <button
                  disabled={busy}
                  onClick={() => act("split")}
                  className="flex items-center gap-2 rounded-xl border border-primary/50 bg-background/70 px-5 py-3 text-sm font-bold uppercase text-foreground disabled:opacity-50"
                >
                  <Split className="size-4" aria-hidden="true" /> İkiye ayır
                </button>
              )}
              {me.can.surrender && (
                <button
                  disabled={busy}
                  onClick={() => act("surrender")}
                  title="Bahsinin yarısını geri alıp eli bırakırsın"
                  className="flex items-center gap-2 rounded-xl border border-border bg-background/50 px-4 py-3 text-xs font-bold uppercase text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  <Flag className="size-4" aria-hidden="true" /> Teslim ol
                </button>
              )}
            </div>
            </div>
          ) : phase === "play" && opened && me && !me.done ? (
            <p className="text-center text-sm text-muted-foreground">
              Sıra {turnSeat ? `Koltuk ${turnSeat}'te` : "diğer oyuncularda"}. Kararlar Koltuk 1'den 6'ya sırayla veriliyor.
            </p>
          ) : (phase === "bet" || phase === "waiting") && me ? (
            <div className="flex w-full flex-col items-center gap-2">
              <FeltBets
                bets={settings.bets}
                sideBets={sideBetsOf(settings)}
                main={me.baseBet}
                pairs={me.side.pairs}
                t213={me.side.t213}
                disabled={busy}
                spare={points}
                onChange={(b, s) => changeBet(b, s)}
                onError={setError}
                last={me.lastBet}
                onRepeat={repeatBet}
              />
              {me.baseBet === 0 ? (
                <p className="text-center text-sm text-muted-foreground">
                  Çip seç, ana bahis yuvarlağına dokun. Yan bahisler isteğe bağlı.
                </p>
              ) : me.ready ? (
                <p className="text-center text-sm text-muted-foreground">
                  {seated > 1
                    ? `Hazırsın. Diğer oyuncular bekleniyor, en geç ${secondsLeft} saniye.`
                    : "Kartlar dağıtılıyor..."}
                </p>
              ) : (
                <button
                  disabled={busy}
                  onClick={dealNow}
                  className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50"
                >
                  <Play className="size-4" aria-hidden="true" />
                  {seated > 1 ? "Hazırım, dağıt" : "Hemen dağıt"}
                </button>
              )}
              <p className="w-full text-pretty px-2 text-center text-xs leading-relaxed text-muted-foreground">
                Koltuk {me.seat} senin, kalkana kadar her el burada oynarsın.
                Basmazsan kartlar {secondsLeft} saniye sonra kendiliğinden
                dağıtılır.
                {me.idle > 0 &&
                  " Son eli kaçırdın, bu eli de kaçırırsan masadan kaldırılırsın."}
              </p>
            </div>
          ) : !me ? (
            <div className="flex w-full flex-col items-center gap-2 sm:gap-3">
              <button
                disabled={busy}
                onClick={() => join()}
                className="flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold uppercase text-primary-foreground disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Armchair className="size-4" aria-hidden="true" />
                )}
                Boş koltuğa otur
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => join(true)}
                className="flex items-center gap-2 rounded-xl border border-primary/60 px-5 py-2.5 text-xs font-bold uppercase text-primary hover:bg-primary/10 disabled:opacity-50"
              >
                <Plus className="size-4" aria-hidden="true" />
                Kendi masanı aç
              </button>
              <p className="text-center text-xs text-muted-foreground">
                {!member
                  ? "Oynamak için giriş yap. İzlemek serbest."
                  : "Boş bir koltuğa dokun, hemen oturursun. Çiplerini oturduktan sonra masaya koyarsın."}
              </p>
            </div>
          ) : phase === "result" && me?.breakdown ? (
            <div className="flex w-full flex-col items-center gap-2">
              <Breakdown seat={me} />
              {!me.leaving && (
                <p className="text-center text-xs text-muted-foreground">
                  Koltuğun seni bekliyor. Yeni elde coin kendiliğinden düşmez: &quot;Bahsi tekrarla&quot;ya bas ya da yeni çip koy.
                </p>
              )}
            </div>
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              {me
                ? phase === "play"
                  ? me.surrendered
                    ? "Teslim oldun, bahsinin yarısı iade edilecek."
                    : "Elin tamam, diğer oyuncular bekleniyor."
                  : phase === "reveal"
                    ? "Sıra krupiyede: kapalı kartını açıyor, sonuç kartlar bitince belli olur."
                    : "Sıra krupiyede."
                : "Bu eli izliyorsun. Bahis süresi açılınca boş koltuğa oturabilirsin."}
            </p>
          )}
          {me && (
            <button
              disabled={busy || me.leaving}
              onClick={leave}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-3 py-1.5 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              {me.leaving ? "El bitince kalkıyorsun" : "Masadan kalk"}
            </button>
          )}
          {notice && !error && (
            <p
              aria-live="polite"
              className="text-center text-sm font-semibold text-primary"
            >
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <p className="hidden text-center text-xs text-muted-foreground sm:block">
            Masada 6 koltuk var. Herkes durunca krupiye hemen açar, süre dolunca
            oynamayan el otomatik durur.
          </p>
        </div>
      </section>
      </DiscardTray.Provider>
      </DeckOrigin.Provider>
      </LandscapeFit>

      <aside className="flex h-fit flex-col gap-4" aria-label="Masa bilgileri">
        <div className={cn(me && "hidden lg:block")}>
          <BlackjackTables
            tables={data.tables}
            current={data.tableNo}
            locked={!!me}
            onView={enterTable}
          />
        </div>
        <TableChat
          key={data.tableNo}
          tableId={`blackjack-masa-${data.tableNo}`}
          className="hidden h-80 lg:flex"
        />
        <BlackjackWatchers names={data.watchers} spectating={!!member && !me} />
        <section
          className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-card p-4"
          aria-labelledby="bj-winners"
        >
          <h3
            id="bj-winners"
            className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wide text-foreground"
          >
            <Trophy className="size-4 text-primary" aria-hidden="true" />
            Son el kazananları
          </h3>
          {!data.lastRound ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Henüz oynanmış el yok.
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Krupiye:{" "}
                {data.lastRound.dealerValue > 21
                  ? `${data.lastRound.dealerValue} (battı)`
                  : data.lastRound.dealerValue}
              </p>
              <LastWinners winners={data.lastRound.winners} />
            </>
          )}
        </section>
        <SidePayoutCard />
      </aside>
    </div>
  );
}

function LastWinners({
  winners,
}: {
  winners: { name: string; won: number }[];
}) {
  if (winners.length === 0)
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        Son elde kazanan yok.
      </p>
    );
  return (
    <ol className="flex flex-col gap-1.5">
      {winners.map((w, i) => (
        <li
          key={`${w.name}-${i}`}
          className="flex items-center justify-between gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm"
        >
          <span className="truncate font-semibold text-foreground">
            {w.name}
          </span>
          <span className="shrink-0 font-bold tabular-nums text-primary">
            +{formatAC(w.won)}
          </span>
        </li>
      ))}
    </ol>
  );
}
