import Link from 'next/link'
import { Send } from 'lucide-react'
import { dmDraftHref } from '@/lib/tg-hub-shared'

const ANGLES = [
  { id: 'yeni', label: 'Yeni ürün eklendi' },
  { id: 'stok', label: 'Yeni stok geldi' },
  { id: 'az', label: 'Az kaldı, kaçırma' },
] as const

/** Turns a product into a ready DM draft for members: new product, restock or last pieces. */
export function MarketDmMenu({ id, name }: { id: string; name: string }) {
  return (
    <details className="relative">
      <summary
        aria-label={`${name} için üyelere DM bildirimi hazırla`}
        title="Üyelere DM bildirimi hazırla"
        className="inline-flex size-9 cursor-pointer list-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden"
      >
        <Send className="size-4" aria-hidden="true" />
      </summary>
      <div className="absolute right-0 z-20 mt-1 flex w-52 flex-col rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg">
        <p className="px-2 py-1 text-xs text-muted-foreground">Üyelere DM bildirimi</p>
        {ANGLES.map((a) => (
          <Link key={a.id} href={dmDraftHref('market', `${id}~${a.id}`)} className="rounded-md px-2 py-1.5 text-sm hover:bg-muted">
            {a.label}
          </Link>
        ))}
      </div>
    </details>
  )
}
