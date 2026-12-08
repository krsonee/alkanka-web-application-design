'use client'

import { useCallback, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

/** Address of a tab, so a right click can open it in a new browser tab. */
export function useTabHref(param = 's') {
  const search = useSearchParams()
  const path = usePathname()
  return useCallback(
    (id: string) => {
      const next = new URLSearchParams(search.toString())
      next.set(param, id)
      return `${path}?${next.toString()}`
    },
    [search, path, param],
  )
}

/** Plain left click stays in the page; Ctrl, Cmd, Shift or the middle button lets the browser open a new tab. */
export function samePageClick(e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; button: number; preventDefault: () => void }) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return false
  e.preventDefault()
  return true
}

/**
 * Keeps the open tab in the address (`?b=community&s=cekim`), so a link opens the right tab and
 * a reload stays on it. Nested tab sets pass their own `param` so they do not overwrite each other.
 */
export function useUrlTab<T extends string>(ids: readonly T[], fallback: T, param = 's'): [T, (id: T) => void] {
  const fromUrl = useSearchParams().get(param)
  const [tab, setTab] = useState<T>(() => (fromUrl && ids.includes(fromUrl as T) ? (fromUrl as T) : fallback))

  const open = useCallback(
    (id: T) => {
      setTab(id)
      const url = new URL(window.location.href)
      url.searchParams.set(param, id)
      window.history.replaceState(window.history.state, '', url)
    },
    [param],
  )

  return [tab, open]
}
