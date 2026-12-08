'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { Send } from 'lucide-react'
import { dmDraftHref } from '@/lib/tg-hub-shared'
import { useEscape } from '@/lib/use-escape'

const ANGLES = [
  { id: 'yeni', label: 'Yeni ürün eklendi' },
  { id: 'stok', label: 'Yeni stok geldi' },
  { id: 'az', label: 'Az kaldı, kaçırma' },
] as const

const MENU_W = 224
const GAP = 6

/**
 * Turns a product into a ready DM draft for members: new product, restock or last pieces.
 * The menu is portalled to <body> with fixed coordinates because product cards clip their
 * overflow; an in-card dropdown was cut off below the action row and could not be clicked.
 */
export function MarketDmMenu({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false)
  const [spot, setSpot] = useState<{ top: number; left: number; up: boolean } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEscape(open, () => {
    setOpen(false)
    button.current?.focus()
  })

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const r = button.current?.getBoundingClientRect()
      if (!r) return
      const height = menu.current?.offsetHeight ?? 150
      const up = r.bottom + GAP + height > window.innerHeight && r.top - GAP - height > 0
      const left = Math.min(Math.max(8, r.right - MENU_W), window.innerWidth - MENU_W - 8)
      setSpot({ top: up ? r.top - GAP - height : r.bottom + GAP, left, up })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (menu.current?.contains(t) || button.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={`${name} için üyelere DM bildirimi hazırla`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Üyelere DM bildirimi hazırla"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground"
      >
        <Send className="size-4" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label="Üyelere DM bildirimi"
            style={{ top: spot?.top ?? -9999, left: spot?.left ?? -9999, width: MENU_W }}
            className="fixed z-[200] flex flex-col rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg"
          >
            <p className="px-2 py-1 text-xs text-muted-foreground">Üyelere DM bildirimi</p>
            {ANGLES.map((a) => (
              <Link
                key={a.id}
                role="menuitem"
                href={dmDraftHref('market', `${id}~${a.id}`)}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                {a.label}
              </Link>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
