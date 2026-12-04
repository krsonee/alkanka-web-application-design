import Link from 'next/link'
import { Send } from 'lucide-react'
import { dmDraftHref, type DmSourceKind } from '@/lib/tg-hub-shared'
import { cn } from '@/lib/utils'

/** Opens the DM announcement screen with this record already turned into an editable draft. */
export function DmDraftLink({ kind, id, name, compact = false, className }: { kind: DmSourceKind; id: string | number; name: string; compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <Link
        href={dmDraftHref(kind, id)}
        aria-label={`${name} için DM bildirimi hazırla`}
        title="DM bildirimi hazırla"
        className={cn('inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground', className)}
      >
        <Send className="size-4" aria-hidden="true" />
      </Link>
    )
  }
  return (
    <Link
      href={dmDraftHref(kind, id)}
      className={cn('inline-flex min-h-9 w-fit items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-muted', className)}
    >
      <Send className="size-4" aria-hidden="true" />
      Üyelere DM bildirimi hazırla
    </Link>
  )
}
