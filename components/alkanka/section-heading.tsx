import type { ReactNode } from 'react'

export function SectionHeading({
  id,
  title,
  description,
  action,
}: {
  id: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-col gap-1.5">
        <h2 id={id} className="font-display text-xl font-bold tracking-tight text-foreground text-balance sm:text-2xl">
          {title}
        </h2>
        {description && <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function SeeAll({ href, label = 'Tümünü gör' }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      className="self-start text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:self-auto"
    >
      {label}
    </a>
  )
}
