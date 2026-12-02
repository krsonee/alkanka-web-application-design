import type { GameGuide as Guide } from '@/lib/game-guides'

export function GameGuide({ title, guide }: { title: string; guide: Guide }) {
  return (
    <section aria-labelledby="oyun-rehberi" className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 sm:p-7 [body:has([data-table-playing])_&]:hidden">
      <div className="flex flex-col gap-2">
        <h2 id="oyun-rehberi" className="font-display text-xl font-bold text-foreground text-balance">
          {title} nasıl oynanır?
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{guide.intro}</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-semibold text-foreground">Temel kurallar</h3>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            {guide.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-semibold text-foreground">Kazanmak için ipuçları</h3>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            {guide.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold text-foreground">Sık sorulanlar</h3>
        <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {guide.faq.map((f) => (
            <details key={f.q} className="group px-4 py-3">
              <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">{f.q}</summary>
              <p className="pt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
