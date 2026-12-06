'use client'

import { useMemo, useState, type ChangeEvent } from 'react'
import useSWR from 'swr'
import { Download, Search, Upload } from 'lucide-react'
import type { ConfigChange } from '@/lib/tg-resilience-shared'
import { askConfirm } from '@/components/panel/confirm-dialog'
import { Card, btnGhost, fmt, useAction, useFirstShown } from '@/components/panel/tg-hub-ui'
import { exportConfigAction, importConfigAction, loadConfigHistoryAction, restoreConfigAction } from '@/app/panel/tg-hub-actions'

const LINES_SHOWN = 6
const PAGE = 20

function ChangeItem({ change, onDone }: { change: ConfigChange; onDone: () => void }) {
  const a = useAction()
  const extra = change.changes.length - LINES_SHOWN

  const restore = async () => {
    const sure = await askConfirm(
      `Ayarlar, ${fmt(change.at)} tarihli "${change.what}" değişikliğinden önceki hâline dönsün mü? O günden sonra yapılan ayar değişiklikleri geri alınır. Bot ve sohbet bağlantılarına dokunulmaz.`,
    )
    if (!sure) return
    a.run(async () => {
      const r = await restoreConfigAction(change.id)
      if (r.ok) onDone()
      return r
    })
  }

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{change.what}</span>
          <span className="text-xs text-muted-foreground">
            {change.who || 'Panel'} · {fmt(change.at)}
          </span>
        </div>
        <button type="button" className={btnGhost} disabled={a.pending} onClick={restore}>
          {a.pending ? 'Dönülüyor…' : 'Bundan önceki hâle dön'}
        </button>
      </div>
      <ul className="flex list-disc flex-col gap-0.5 pl-5 text-xs leading-relaxed text-foreground [overflow-wrap:anywhere]">
        {change.changes.slice(0, LINES_SHOWN).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {extra > 0 && (
        <details className="group text-xs">
          <summary className="cursor-pointer pl-5 font-semibold text-muted-foreground hover:text-foreground">
            <span className="group-open:hidden">{extra} değişiklik daha göster</span>
            <span className="hidden group-open:inline">Gizle</span>
          </summary>
          <ul className="mt-0.5 flex list-disc flex-col gap-0.5 pl-5 leading-relaxed text-foreground [overflow-wrap:anywhere]">
            {change.changes.slice(LINES_SHOWN).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      {a.note}
    </li>
  )
}

export function HistorySection() {
  const { ref, shown } = useFirstShown<HTMLDivElement>()
  const backup = useAction()
  const { data, error, isLoading, mutate } = useSWR(shown ? 'tg-config-history' : null, () => loadConfigHistoryAction(), { revalidateOnFocus: false })
  const reload = () => void mutate()
  const [query, setQuery] = useState('')
  const [person, setPerson] = useState('')
  const [limit, setLimit] = useState(PAGE)

  const download = () =>
    backup.run(async () => {
      const r = await exportConfigAction()
      if (r.ok && r.json) {
        const url = URL.createObjectURL(new Blob([r.json], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = url
        a.download = `telegram-ayar-yedegi-${new Date().toISOString().slice(0, 10)}.json`
        a.click()
        URL.revokeObjectURL(url)
      }
      return { ok: r.ok, message: r.message }
    })

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Clearing the field lets the same file be picked again after a failed try.
    e.target.value = ''
    if (!file) return
    const text = await file.text()
    if (!(await askConfirm(`"${file.name}" yedeğindeki ayarlar şu anki ayarların yerine geçsin mi? Bot ve sohbet bağlantılarına dokunulmaz; bu değişiklik de geçmişe yazılır ve geri alınabilir.`))) return
    backup.run(async () => {
      const r = await importConfigAction(text)
      if (r.ok) reload()
      return r
    })
  }

  const people = useMemo(() => [...new Set((data ?? []).map((c) => c.who || 'Panel'))].sort((x, y) => x.localeCompare(y, 'tr')), [data])
  const shownList = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr')
    return (data ?? []).filter((c) => {
      if (person && (c.who || 'Panel') !== person) return false
      if (!q) return true
      return [c.what, c.who, ...c.changes].some((t) => (t || '').toLocaleLowerCase('tr').includes(q))
    })
  }, [data, query, person])
  const page = shownList.slice(0, limit)

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Card
        title="Kim neyi değiştirdi"
        hint="Her kayıtta ayarların değişiklikten önceki hâli saklanır; istediğin kayda dönebilirsin. Son 200 değişiklik tutulur."
      >
        {error ? (
          <p className="text-sm text-foreground">
            Geçmiş okunamadı.{' '}
            <button type="button" className="font-semibold underline underline-offset-2" onClick={reload}>
              Tekrar dene
            </button>
          </p>
        ) : !data ? (
          <p className="text-sm text-muted-foreground">{isLoading || !shown ? 'Yükleniyor…' : 'Geçmiş yok.'}</p>
        ) : data.length ? (
          <div className="flex flex-col gap-3">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
              <label className="relative flex items-center">
                <span className="sr-only">Geçmişte ara</span>
                <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setLimit(PAGE)
                  }}
                  placeholder="Ayar adı, kişi ya da değer ara"
                  className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="flex">
                <span className="sr-only">Kişiye göre süz</span>
                <select
                  value={person}
                  onChange={(e) => {
                    setPerson(e.target.value)
                    setLimit(PAGE)
                  }}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Herkes</option>
                  {people.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {shownList.length === data.length ? `${data.length} kayıt` : `${data.length} kayıttan ${shownList.length} tanesi`}
            </p>
            {page.length ? (
              <ul className="flex flex-col divide-y divide-border">
                {page.map((c) => (
                  <ChangeItem key={c.id} change={c} onDone={reload} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Bu aramaya uyan kayıt yok.</p>
            )}
            {shownList.length > limit && (
              <button type="button" className={`${btnGhost} self-start`} onClick={() => setLimit((n) => n + PAGE)}>
                {Math.min(PAGE, shownList.length - limit)} kayıt daha göster
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Henüz kayıt yok. Bundan sonra kaydedilen her ayar değişikliği burada görünür.</p>
        )}
      </Card>

      <Card
        title="Ayar yedeği"
        hint="Bekçi, Koruma, Destek, Oto Cevap ve Sayaç ayarları tek dosyaya iner. Bot ve sohbet bağlantıları değişmez."
      >
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${btnGhost} gap-2`} disabled={backup.pending} onClick={download}>
            <Download className="size-4" aria-hidden="true" />
            Yedeği indir
          </button>
          <label className={`${btnGhost} cursor-pointer gap-2 focus-within:ring-2 focus-within:ring-ring ${backup.pending ? 'pointer-events-none opacity-50' : ''}`}>
            <Upload className="size-4" aria-hidden="true" />
            Yedekten yükle
            <input type="file" accept="application/json,.json" className="sr-only" disabled={backup.pending} onChange={upload} />
          </label>
        </div>
        {backup.note}
      </Card>
    </div>
  )
}
