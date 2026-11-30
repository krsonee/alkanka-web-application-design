import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { JakoPose } from './jako'

export type HeroStat = { label: string; value: string }

const TONES = {
  gold: { text: 'text-primary', ring: 'border-primary/30', chip: 'border-primary/25 bg-primary/10 text-primary', glow: 'oklch(0.8 0.135 86 / 0.22)', bar: 'bg-primary' },
  accent: { text: 'text-accent', ring: 'border-accent/30', chip: 'border-accent/25 bg-accent/10 text-accent', glow: 'oklch(0.74 0.13 232 / 0.22)', bar: 'bg-accent' },
  live: { text: 'text-live', ring: 'border-live/30', chip: 'border-live/25 bg-live/10 text-live', glow: 'oklch(0.78 0.18 150 / 0.2)', bar: 'bg-live' },
} as const

const FADE_FROM_LEFT =
  'sm:[-webkit-mask-image:linear-gradient(to_right,transparent,#000_32%)] sm:[mask-image:linear-gradient(to_right,transparent,#000_32%)]'

/**
 * Phones get a band that runs edge to edge: the artwork fills it and fades into the page, the title sits on top.
 * From tablets up it is the framed card with the artwork on the right.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  stats,
  highlights,
  image,
  tone = 'gold',
  compact = false,
  children,
}: {
  compact?: boolean
  eyebrow: string
  title: string
  description: string
  pose?: JakoPose
  speech?: string
  stats?: HeroStat[]
  highlights?: string[]
  image?: string
  tone?: keyof typeof TONES
  children?: ReactNode
}) {
  const t = TONES[tone]

  return (
    <header
      className={cn(
        'alk-panel relative isolate overflow-hidden max-sm:-mx-4 max-sm:-mt-5 max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none',
      )}
    >

      {image && (
        <div
          className={cn(
            '-z-10 max-sm:absolute max-sm:inset-0',
            FADE_FROM_LEFT,
            compact
              ? 'sm:absolute sm:inset-y-0 sm:right-0 sm:aspect-[1584/672] sm:w-auto sm:max-w-[48%]'
              : 'sm:absolute sm:inset-y-0 sm:right-0 sm:aspect-[1584/672] sm:h-full sm:w-auto sm:max-w-[68%]',
          )}
        >
          <Image
            src={image || '/placeholder.svg'}
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 900px, 100vw"
            className="object-cover object-right max-sm:object-[50%_30%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-background via-background/65 to-background/25 sm:hidden"
          />
        </div>
      )}
      {image && compact && (
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-card via-card/70 to-transparent max-sm:hidden" />
      )}

      <div
        className={cn(
          'relative flex flex-col justify-center max-sm:px-4 max-sm:pb-3',
          image ? 'max-sm:pt-24' : 'max-sm:pt-6',
          compact ? 'gap-4 sm:h-48 sm:p-6' : 'gap-6 sm:min-h-72 sm:p-8',
        )}
      >
        <div className={cn('flex flex-col', compact ? 'gap-3 sm:max-w-[60%]' : 'gap-4 sm:max-w-[52%]')}>
          <nav aria-label="Konum" className="flex items-center gap-1 text-xs text-muted-foreground max-sm:hidden">
            <Link href="/" className="hover:text-foreground">
              Ana sayfa
            </Link>
            <ChevronRight className="size-3" aria-hidden="true" />
            <span className="font-medium text-foreground/80">{eyebrow}</span>
          </nav>
          <div className="flex flex-col gap-2 max-sm:gap-1">
            <h1
              className={cn(
                'font-display font-bold tracking-tight text-foreground text-balance max-sm:text-3xl max-sm:leading-9',
                compact ? 'sm:text-3xl' : 'sm:text-[2.5rem] sm:leading-[1.1]',
              )}
            >
              {title}
            </h1>
            <p
              className={cn(
                'max-w-xl text-sm leading-relaxed text-pretty [text-shadow:0_1px_8px_oklch(0_0_0/0.85)] max-sm:max-w-[36ch] max-sm:text-foreground/80 sm:pt-1 sm:font-medium sm:text-foreground/90',
                compact ? 'sm:line-clamp-2' : 'sm:text-base',
              )}
            >
              {description}
            </p>
          </div>
          {!compact && highlights && highlights.length > 0 && (
            <ul className="flex flex-wrap gap-2 max-sm:hidden">
              {highlights.map((h) => (
                <li key={h} className="inline-flex items-center gap-2 rounded-md bg-foreground/[0.06] px-2.5 py-1 text-xs font-medium text-foreground/85">
                  <span aria-hidden="true" className={cn('size-1.5 rounded-full', t.bar)} />
                  {h}
                </li>
              ))}
            </ul>
          )}
          {stats && !compact && (
            <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 sm:flex sm:w-fit sm:flex-wrap sm:gap-x-10">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{s.label}</dt>
                  <dd className="font-display text-xl font-bold tabular-nums text-foreground">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </div>
      </div>
    </header>
  )
}
