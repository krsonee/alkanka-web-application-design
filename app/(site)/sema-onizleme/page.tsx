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

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8">
      <h1 className="font-display text-2xl font-bold text-foreground">Turnuva şeması önizleme (sahte veri)</h1>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-base font-bold uppercase text-foreground">Eleme · 90 oyuncu · 3. tur canlı</h2>
        <BracketView bracket={duel} me={me} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-base font-bold uppercase text-foreground">Eleme · 12 oyuncu · bitti</h2>
        <BracketView bracket={small} closed />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-base font-bold uppercase text-foreground">4 kişilik masa elemesi · 30 oyuncu</h2>
        <BracketView bracket={tables} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-base font-bold uppercase text-foreground">Fikstürlü lig · 8 oyuncu</h2>
        <LeagueView bracket={league} order={many(8)} me={many(8)[2]} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-base font-bold uppercase text-foreground">Puan ligi · 24 oyuncu</h2>
        <PointsView rows={points} names={{}} me={many(24)[14]} maxGames={20} />
      </section>
    </main>
  )
}
