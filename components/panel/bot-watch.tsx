'use client'

import { useState, useTransition } from 'react'
import { saveBotWatchAction } from '@/app/panel/market-actions'

type Settings = { on: boolean; days: number; minGames: number; rate: number }
type Hit = { game: string; games: number; wins: number; pct: number; profit: number }
type Row = { userId: string; userName: string; hits: Hit[] }

const NAMES: Record<string, string> = {
  tavla: 'Tavla', okey: 'Okey', bilardo: 'Bilardo', 'kafa-topu': 'Kafa Topu', 'kafa-basketbolu': 'Kafa Basketbolu',
}

export function BotWatch({ settings, list }: { settings: Settings; list: Row[] }) {
  const [form, setForm] = useState(settings)
  const [msg, setMsg] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function save() {
    start(async () => {
      const res = await saveBotWatchAction(form)
      setMsg(res.ok ? res.message ?? 'Kaydedildi.' : res.error)
    })
  }

  const num = (key: 'days' | 'minGames' | 'rate', label: string, hint: string, min: number, max: number) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
        className="h-10 rounded-md border border-border bg-background px-3"
      />
      <span className="text-xs text-muted-foreground">{hint}</span>
    </label>
  )

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold">Şüpheli üye işareti</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Bir oyunda bota karşı galibiyet oranı aşağıdaki sınırı geçen üyenin market talebi otomatik teslim edilmez, talepte
            &quot;Şüpheli&quot; notuyla bekler ve Telegram onay mesajına uyarı düşer. Üyeden hiçbir şey alınmaz; karar ekibindir.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.on} onChange={(e) => setForm({ ...form, on: e.target.checked })} className="size-4" />
          İşaretleme açık
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          {num('days', 'Kaç güne bakılsın', '1-90 gün (varsayılan 14)', 1, 90)}
          {num('minGames', 'En az maç sayısı', '5-500 maç (varsayılan 20)', 5, 500)}
          {num('rate', 'Galibiyet oranı (%)', '50-100 (varsayılan 75)', 50, 100)}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {pending ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
          {msg && <p className="text-sm text-muted-foreground" role="status">{msg}</p>}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">Şu an sınırı geçen üyeler ({list.length})</h3>
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sınırı geçen üye yok.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((r) => (
              <li key={r.userId} className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3">
                <a href={`/panel?b=members&q=${encodeURIComponent(r.userName)}`} className="font-medium underline-offset-2 hover:underline">
                  {r.userName}
                </a>
                {r.hits.map((h) => (
                  <p key={h.game} className="text-sm text-muted-foreground">
                    {NAMES[h.game] ?? h.game}: {h.games} maçta {h.wins} galibiyet (%{h.pct}),{' '}
                    <span className={h.profit >= 0 ? 'text-destructive' : ''}>
                      {h.profit >= 0 ? '+' : ''}
                      {h.profit.toLocaleString('tr-TR')} KC
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
