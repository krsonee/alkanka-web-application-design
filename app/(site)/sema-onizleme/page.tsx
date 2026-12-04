'use client'

import { BracketView } from '@/components/alkanka/arena/bracket-view'
import { LeagueView } from '@/components/alkanka/arena/league-view'
import { PointsView } from '@/components/alkanka/arena/points-view'
import { createBracket, createTableBracket, isDecided, isRealMatch, setMatchWinner, setTableResult, type Bracket } from '@/lib/bracket'
import { createLeague, setLeagueWinner } from '@/lib/league'

export const dynamic = 'force-dynamic'

const NAMES = 'Derya0618 gokhan0791 Makroz rEIS Arslan20221 Kralex90 Teo45man ironMan456 Msim94 goktug1 djsertaj Kamali433 Dilaali61 kronosbergelmir pawned grkan1905 arthur seher11 mehmeteskisehir Seneca97 halilator Gemici2323 mke8484 Eengginn hasan5559 meehmet48 Yakup4734 miraysimayy semihdgn97 babasahalarda Geyik06 xlusz erendik232 Nihan058 alihanbrgz Byyusuf17 Archivad oguzhanpekdemir Mami118 FREDOMS6161 Awcute master169 Anilpakkan Sensinnn Ceng45 halil6363 nemtra00 byozzkan cepwap memo35351 dose124 sertip'.split(' ')
const many = (n: number) => Array.from({ length: n }, (_, i) => NAMES[i % NAMES.length] + (i >= NAMES.length ? String(i) : ''))

function playDuel(b: Bracket, rounds: number, share: number) {
  let next = b
  for (let ri = 0; ri < rounds; ri++) {
    const partial = ri === rounds - 1 ? share : 1
    next.rounds[ri].forEach((m, mi) => {
      if (mi >= next.rounds[ri].length * partial) return
      const now = next.rounds[ri][mi]
      if (isRealMatch(now) && !isDecided(now)) next = setMatchWinner(next, ri, mi, now.players[mi % 3 === 0 ? 1 : 0])
    })
  }
  return next
}

function playTables(b: Bracket, share: number) {
  let next = b
  next.rounds[0].forEach((_, mi) => {
    if (mi >= next.rounds[0].length * share) return
    const m = next.rounds[0][mi]
    const seated = m.players.filter((p): p is string => Boolean(p))
    if (!isRealMatch(m) || isDecided(m)) return
    next = setTableResult(next, 0, mi, seated, seated.slice(0, 2))
  })
  return next
}

export default function Page() {
  const duel = playDuel(createBracket(many(90), 2), 3, 0.5)
  const me = duel.rounds[2].find((m) => isRealMatch(m) && !isDecided(m))?.players[0] ?? null
  const small = playDuel(createBracket(many(12), 2), 4, 1)
  const tables = playTables(createTableBracket(many(30), 4, 2), 0.6)

  let league = createLeague(many(8), 1)
  for (let ri = 0; ri < 3; ri++) league.rounds[ri].forEach((m, mi) => (league = setLeagueWinner(league, ri, mi, m.players[mi % 2])))

  const points = many(24).map((key, i) => ({ key, played: 20 - (i % 7), wins: 14 - Math.floor(i / 2), draws: i % 3, losses: 3 + (i % 5), points: 45 - i * 2 }))

  const watch = () => '/oyunlar/okey'
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-3 px-3 py-6 sm:px-4">
      <h1 className="font-display text-xl font-bold text-foreground">Turnuva şeması önizleme (sahte veri)</h1>
      <Fold title="Okey Kupası" sub="Eleme · 90 oyuncu · 3. tur canlı" live>
        <BracketView bracket={duel} me={me} watch={watch} />
      </Fold>
      <Fold title="Tavla Gecesi" sub="Eleme · 12 oyuncu · bitti">
        <BracketView bracket={small} closed />
      </Fold>
      <Fold title="101 Okey Masası" sub="4 kişilik masa elemesi · 30 oyuncu" live>
        <BracketView bracket={tables} watch={watch} />
      </Fold>
      <Fold title="Tavla Ligi" sub="Fikstürlü lig · 8 oyuncu" live>
        <LeagueView bracket={league} order={many(8)} me={many(8)[2]} watch={watch} />
      </Fold>
      <Fold title="Okey Puan Ligi" sub="Puan ligi · 24 oyuncu">
        <PointsView rows={points} names={{}} me={many(24)[14]} maxGames={20} />
      </Fold>
    </main>
  )
}

function Fold({ title, sub, live, children }: { title: string; sub: string; live?: boolean; children: React.ReactNode }) {
  return (
    <details className="group min-w-0 rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-display text-sm font-bold text-foreground">{title}</span>
          <span className="truncate text-xs text-muted-foreground">{sub}</span>
        </span>
        {live ? <span className="shrink-0 rounded-md bg-destructive/15 px-2 py-0.5 text-[10px] font-bold text-destructive">CANLI</span> : null}
        <span className="shrink-0 text-xs font-bold text-primary group-open:hidden">Aç</span>
        <span className="hidden shrink-0 text-xs font-bold text-muted-foreground group-open:inline">Kapat</span>
      </summary>
      <div className="min-w-0 border-t border-border p-3">{children}</div>
    </details>
  )
}
