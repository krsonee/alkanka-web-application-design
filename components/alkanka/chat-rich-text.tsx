import { ExternalLink } from 'lucide-react'
import { splitLinks, type ChatButton } from '@/lib/chat-links-shared'

const OUTSIDE = { target: '_blank', rel: 'noopener noreferrer nofollow ugc' } as const

export function ChatText({ text }: { text: string }) {
  return (
    <span className="whitespace-pre-line break-words text-foreground">
      {splitLinks(text).map((part, i) =>
        part.href ? (
          <a key={i} href={part.href} {...OUTSIDE} className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  )
}

export function ChatButtons({ buttons }: { buttons: ChatButton[] }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {buttons.map((b, i) => (
        <a
          key={`${b.url}-${i}`}
          href={b.url}
          {...OUTSIDE}
          className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-md border border-border bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <span className="truncate font-bold underline underline-offset-2">{b.text}</span>
          <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
        </a>
      ))}
    </div>
  )
}
