'use client'

import { useCallback, useEffect, useState } from 'react'
import { readAddress, writeAddress } from '@/components/alkanka/use-address-choice'

export const ROUND_PARAM = 'tur'

/** `?tur=3` opens the third round; a number outside the bracket is ignored. */
export const roundFromAddress = (word: string | undefined, total: number): number | null => {
  if (!word || !/^\d{1,3}$/.test(word)) return null
  const n = Number(word)
  return n >= 1 && n <= total ? n - 1 : null
}

/**
 * Keeps the chosen round of a tournament in the address, so a copied link opens that round.
 * The page is drawn with `fallback` (the round being played) and the address is applied right after;
 * choosing the fallback round leaves the address clean.
 */
export function useRoundAddress(total: number, fallback: number): [number, (next: number) => void] {
  const [round, setRound] = useState(fallback)

  useEffect(() => {
    const asked = roundFromAddress(readAddress(ROUND_PARAM), total)
    if (asked !== null) setRound(asked)
  }, [total])

  const choose = useCallback(
    (next: number) => {
      setRound(next)
      writeAddress(ROUND_PARAM, next === fallback ? null : String(next + 1))
    },
    [fallback],
  )

  return [round, choose]
}
