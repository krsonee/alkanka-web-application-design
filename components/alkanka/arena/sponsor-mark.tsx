import type { TournamentSponsor } from '@/lib/tournaments-shared'

/** The sponsor a cash tournament belongs to, shown above its title. */
export function SponsorMark({ sponsor }: { sponsor: TournamentSponsor }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground">
      {sponsor.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- sponsor logos come from any host the panel saved
        <img src={sponsor.logo} alt="" className="h-4 w-auto max-w-16 shrink-0 object-contain" />
      ) : null}
      <span className="truncate">{`${sponsor.name} sponsor turnuvası · nakit ödül`}</span>
    </span>
  )
}
