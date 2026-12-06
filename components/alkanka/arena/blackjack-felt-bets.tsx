"use client";

import { useState } from "react";
import { Repeat, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatAC } from "../points-context";

/** Chip colours from the smallest to the largest value, like a real casino rack. */
const CHIP_TONES = ["bj-chip-1", "bj-chip-2", "bj-chip-3", "bj-chip-4", "bj-chip-5", "bj-chip-6"];

/**
 * The chip colour a pile of `amount` coins is shown in: the tone of the largest rack chip it reaches,
 * so five 10 KC chips (50 KC) sit in the circle as the 50 KC chip's colour, not the 10's.
 */
export function chipTone(amount: number, rack: number[]) {
  const sorted = [...rack].sort((a, b) => a - b);
  let idx = 0;
  sorted.forEach((v, i) => {
    if (amount >= v) idx = i;
  });
  return CHIP_TONES[Math.min(idx, CHIP_TONES.length - 1)];
}

type Props = {
  bets: number[];
  /** Chips for Perfect Pairs and 21+3, set in the panel apart from the main bet's chips. */
  sideBets: number[];
  main: number;
  pairs: number;
  t213: number;
  disabled?: boolean;
  /** Balance left after what is already on the felt. */
  spare: number;
  onChange: (main: number, side: { pairs: number; t213: number }) => void;
  onError: (msg: string) => void;
  /** Stake of the last hand; offered back while the spot is empty. */
  last?: { main: number; pairs: number; t213: number };
  onRepeat?: () => void;
};

/**
 * The player's betting spot: a rack of chips, then the main bet circle in the middle with
 * Perfect Pairs on its left and 21+3 on its right. Pick a chip, then tap a circle to put it there.
 */
export function FeltBets({ bets, sideBets, main, pairs, t213, disabled = false, spare, onChange, onError, last, onRepeat }: Props) {
  const chips = [...bets].sort((a, b) => a - b);
  const sideChips = [...sideBets].sort((a, b) => a - b);
  const [picked, setPicked] = useState<number>(chips[0] ?? 0);
  const [pickedSide, setPickedSide] = useState<number>(sideChips[0] ?? 0);
  const max = Math.max(...chips);
  const min = Math.min(...chips);
  const sideMax = Math.max(...sideChips);
  const sideMin = Math.min(...sideChips);
  const repeatable = !!onRepeat && !!last && last.main > 0 && main === 0 && pairs === 0 && t213 === 0;
  const lastTotal = last ? last.main + last.pairs + last.t213 : 0;

  function toMain() {
    if (!picked) return onError("Önce bir çip seç.");
    const next = Math.min(max, main + picked);
    if (next === main) return onError(`Ana bahis en fazla ${formatAC(max)} KC.`);
    if (next - main > spare) return onError("Bakiyen bu çip için yetersiz.");
    onChange(Math.max(min, next), { pairs, t213 });
  }

  function toSide(key: "pairs" | "t213") {
    if (main <= 0) return onError("Yan bahis için önce ana bahise çip koy.");
    if (!pickedSide) return onError("Önce yan bahis çiplerinden birini seç.");
    const cur = key === "pairs" ? pairs : t213;
    const next = Math.max(sideMin, Math.min(sideMax, cur + pickedSide));
    if (next === cur) return onError(`Yan bahis en fazla ${formatAC(sideMax)} KC.`);
    if (next - cur > spare) return onError("Bakiyen bu çip için yetersiz.");
    onChange(main, key === "pairs" ? { pairs: next, t213 } : { pairs, t213: next });
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="flex w-full max-w-md items-center justify-center gap-3 sm:gap-6">
        <SpotButton label="Perfect Pairs" short="Çift" amount={pairs} rack={sideChips} disabled={disabled} onClick={() => toSide("pairs")} />
        <SpotButton label="Ana bahis" short="Ana bahis" amount={main} rack={chips} main disabled={disabled} onClick={toMain} />
        <SpotButton label="21+3" short="21+3" amount={t213} rack={sideChips} disabled={disabled} onClick={() => toSide("t213")} />
      </div>

      <dl className="grid w-full max-w-md grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-background/50 px-2 py-1.5">
          <dt className="text-muted-foreground">Çift</dt>
          <dd className="font-bold tabular-nums text-foreground">{formatAC(pairs)} KC</dd>
        </div>
        <div className="rounded-lg bg-primary/15 px-2 py-1.5">
          <dt className="text-primary">Ana bahis</dt>
          <dd className="font-bold tabular-nums text-foreground">{formatAC(main)} KC</dd>
        </div>
        <div className="rounded-lg bg-background/50 px-2 py-1.5">
          <dt className="text-muted-foreground">21+3</dt>
          <dd className="font-bold tabular-nums text-foreground">{formatAC(t213)} KC</dd>
        </div>
      </dl>

      <p className="text-xs font-bold text-primary">
        Ana bahis çipleri · {formatAC(min)}-{formatAC(max)} KC
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" role="radiogroup" aria-label="Ana bahis çipi seç">
        {chips.map((b, i) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={picked === b}
            disabled={disabled}
            onClick={() => setPicked(b)}
            className={cn(
              "bj-chip touch-manipulation",
              CHIP_TONES[Math.min(i, CHIP_TONES.length - 1)],
              picked === b && "bj-chip-picked",
            )}
          >
            <span>{formatAC(b)}</span>
          </button>
        ))}
      </div>

      <p className="text-xs font-bold text-muted-foreground">
        Yan bahis çipleri (Çift ve 21+3) · {formatAC(sideMin)}-{formatAC(sideMax)} KC
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" role="radiogroup" aria-label="Yan bahis çipi seç">
        {sideChips.map((b, i) => (
          <button
            key={b}
            type="button"
            role="radio"
            aria-checked={pickedSide === b}
            disabled={disabled}
            onClick={() => setPickedSide(b)}
            className={cn(
              "bj-chip touch-manipulation scale-90",
              CHIP_TONES[Math.min(i, CHIP_TONES.length - 1)],
              pickedSide === b && "bj-chip-picked",
            )}
          >
            <span>{formatAC(b)}</span>
          </button>
        ))}
      </div>

      {repeatable && last ? (
        <button
          type="button"
          disabled={disabled || last.main > spare}
          onClick={onRepeat}
          className="flex items-center gap-2 rounded-xl border border-primary bg-primary/15 px-5 py-2.5 text-sm font-bold text-primary transition-colors hover:bg-primary/25 disabled:opacity-50"
        >
          <Repeat className="size-4" aria-hidden="true" />
          Bahsi tekrarla · {formatAC(lastTotal > spare ? last.main : lastTotal)} KC
        </button>
      ) : null}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || (main === 0 && pairs === 0 && t213 === 0)}
          onClick={() => onChange(0, { pairs: 0, t213: 0 })}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-3 py-1.5 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
        >
          <X className="size-3.5" aria-hidden="true" />
          Çipleri topla
        </button>
        <button
          type="button"
          disabled={disabled || (pairs === 0 && t213 === 0)}
          onClick={() => onChange(main, { pairs: 0, t213: 0 })}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-3 py-1.5 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Yan bahisleri kaldır
        </button>
      </div>
      <p className="text-pretty text-center text-xs leading-relaxed text-muted-foreground">
        Ana bahis için üst sıradan çip seçip ortadaki yuvarlağa, yan bahis için alt sıradan çip seçip Çift (sol) ya da 21+3 (sağ) yuvarlağına dokun.
      </p>
    </div>
  );
}

function SpotButton({
  label,
  short,
  amount,
  rack,
  main = false,
  disabled,
  onClick,
}: {
  label: string;
  short: string;
  amount: number;
  rack: number[];
  main?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${label}: ${formatAC(amount)} KC. Seçili çipi koymak için dokun.`}
      className={cn(
        "bj-spot flex shrink-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-full text-center disabled:opacity-60",
        main ? "size-28 sm:size-36" : "size-20 sm:size-24",
        amount > 0 && "bj-spot-filled",
      )}
    >
      <span className={cn("font-bold uppercase leading-tight tracking-wide text-primary", main ? "text-[11px] sm:text-xs" : "text-[9px] sm:text-[10px]")}>
        {short}
      </span>
      {amount > 0 ? (
        <span
          className={cn("bj-chip pointer-events-none", chipTone(amount, rack), main ? "bj-chip-pot" : "bj-chip-pot-sm")}
          aria-hidden="true"
        >
          <span>{formatAC(amount)}</span>
        </span>
      ) : (
        <span className={cn("font-black tabular-nums text-foreground/50", main ? "text-base sm:text-xl" : "text-xs sm:text-sm")}>0</span>
      )}
    </button>
  );
}
