'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Check, Loader2, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { loadCashPrizes, setCashPrizePaid } from '@/app/panel/arena-actions'
import type { TournamentSponsor } from '@/lib/tournaments-shared'

/** Who the sponsor owes cash to after a sponsor tournament, with a "paid" mark per place. */
export function TournamentCash({ id, sponsor }: { id: number; sponsor: TournamentSponsor }) {
  const { data, error, isLoading, mutate } = useSWR(['panel:cash', id], () => loadCashPrizes(id))
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const prizes = data?.prizes ?? []
  const owed = prizes.filter((p) => p.status === 'bekliyor')

  const mark = async (key: string, paid: boolean) => {
    setBusy(key)
    const r = await setCashPrizePaid(id, key, paid)
    setNote(r.ok ? null : (r.message ?? 'Kaydedilemedi.'))
    await mutate()
    setBusy(null)
  }

  return (
    <section aria-label="Nakit ödül listesi" className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-bold text-foreground">Nakit ödül listesi</h4>
        <p className="text-xs text-muted-foreground">
          {prizes.length
            ? `${sponsor.name} ödeyecek · ${owed.length} bekliyor · toplam ${owed.reduce((s, p) => s + p.amount, 0).toLocaleString('tr-TR')} ₺`
            : `${sponsor.name} ödeyecek`}
        </p>
      </div>
      {isLoading && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" aria-hidden="true" />Liste okunuyor</p>}
      {(error || data?.message) && <p className="text-xs font-semibold text-destructive">{data?.message ?? 'Liste okunamadı.'}</p>}
      {!isLoading && !prizes.length && !data?.message && (
        <p className="text-xs leading-relaxed text-muted-foreground">Ödül alan sıra yok ya da kazananların hesabı bulunamadı. Turnuva bittiğinde kazananlar buraya kendiliğinden yazılır.</p>
      )}
      {prizes.length > 0 && (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
          {prizes.map((p) => (
            <li key={p.playerKey} className="flex flex-col gap-2 px-3 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-x-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="break-words font-semibold text-foreground">{`${p.label} · ${p.name}`}</span>
                <span className={cn('break-words text-xs leading-relaxed', p.account ? 'text-muted-foreground' : 'text-destructive')}>
                  {p.account ? `${sponsor.name} hesabı: ${p.account}` : `${sponsor.name} hesabı bağlı değil: ödemeden önce üyeyle iletişime geç`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span className="font-bold tabular-nums text-foreground">{`${p.amount.toLocaleString('tr-TR')} ₺`}</span>
                <button
                  type="button"
                  disabled={busy === p.playerKey}
                  onClick={() => mark(p.playerKey, p.status === 'bekliyor')}
                  className={cn(
                    'flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold disabled:opacity-50',
                    p.status === 'bekliyor' ? 'border-primary/50 text-foreground hover:bg-primary/10' : 'border-border text-muted-foreground hover:bg-secondary',
                  )}
                >
                  {busy === p.playerKey ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : p.status === 'bekliyor' ? <Check className="size-3.5" aria-hidden="true" /> : <Undo2 className="size-3.5" aria-hidden="true" />}
                  {p.status === 'bekliyor' ? 'Ödendi' : 'Ödendi · geri al'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {note && <p role="alert" className="text-xs font-semibold text-destructive">{note}</p>}
    </section>
  )
}
