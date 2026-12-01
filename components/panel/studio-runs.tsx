'use client'

import { CheckCircle2, CircleAlert, Loader2, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import useSWR, { mutate } from 'swr'
import type { StudioRun, StudioRunDetail } from '@/lib/studio-runs-shared'

export const RUNS_KEY = '/api/studio/runs'

type RunList = { runs: StudioRun[] }

async function readRuns(url: string): Promise<RunList> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

export function useStudioRuns(enabled = true) {
  return useSWR<RunList>(enabled ? RUNS_KEY : null, readRuns, {
    refreshInterval: (data) => (data?.runs.some((r) => r.status === 'running') ? 4000 : 0),
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })
}

export async function markRunsSeen(ids: number[]) {
  if (!ids.length) return
  await fetch(RUNS_KEY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seen: ids }),
  }).catch(() => {})
  await mutate(RUNS_KEY)
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Waits on the server for a run started earlier; the work goes on even if nobody waits. */
async function followRun(id: number): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  let misses = 0
  for (;;) {
    await sleep(3000)
    try {
      const res = await fetch(`${RUNS_KEY}?id=${id}`, { cache: 'no-store' })
      if (res.status === 401) return { ok: false, status: 401, error: 'Oturum süresi doldu, tekrar giriş yap.' }
      if (!res.ok) throw new Error(String(res.status))
      misses = 0
      const { run } = (await res.json()) as { run: StudioRunDetail }
      if (run.status === 'running') continue
      await markRunsSeen([id])
      if (run.status === 'done' && run.result) return { ok: true, data: run.result }
      return { ok: false, status: 500, error: run.error || 'Üretim başarısız oldu.' }
    } catch {
      misses += 1
      if (misses >= 10) {
        return { ok: false, status: 0, error: 'Bağlantı koptu. Üretim sunucuda sürüyorsa Stüdyo şeridinde görünür.' }
      }
    }
  }
}

/**
 * Starts a Studio job and waits for its answer. The server answers with a run number and keeps
 * working after the page is left; the strip picks the run up again when staff come back.
 */
export async function runStudio(url: string, body: Record<string, unknown>) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (!res.ok) {
      const error = typeof data?.error === 'string' && data.error ? data.error : 'Üretim başarısız oldu.'
      return { ok: false as const, status: res.status, error }
    }
    if (data && typeof data.runId === 'number') {
      await mutate(RUNS_KEY)
      return await followRun(data.runId)
    }
    return { ok: true as const, data: data ?? {} }
  } catch {
    return { ok: false as const, status: 0, error: 'Bağlantı koptu, tekrar dene.' }
  }
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

function elapsed(from: string, now: number) {
  const seconds = Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Reloads the job lists whenever a run that was going has finished. */
function useRefreshOnFinish(runs: StudioRun[]) {
  const router = useRouter()
  const going = useRef<Set<number>>(new Set())
  useEffect(() => {
    const now = new Set(runs.filter((r) => r.status === 'running').map((r) => r.id))
    const finished = [...going.current].some((id) => !now.has(id))
    going.current = now
    if (finished) router.refresh()
  }, [runs, router])
}

/** Studio's own list of jobs still being made, and finished ones not looked at yet. */
export function StudioRunsStrip() {
  const { data } = useStudioRuns()
  const runs = data?.runs ?? []
  const running = runs.filter((r) => r.status === 'running')
  const now = useNow(running.length > 0)
  useRefreshOnFinish(runs)
  if (!runs.length) return null

  return (
    <section aria-label="Devam eden üretimler" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          {running.length ? `${running.length} üretim sürüyor` : 'Üretimler tamamlandı'}
        </h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Sayfadan çıkabilirsin; üretim sunucuda devam eder, bittiğinde aşağıdaki listeye eklenir.
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {runs.map((run) => (
          <li key={run.id} className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm">
            {run.status === 'running' ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-primary" aria-hidden />
            ) : run.status === 'done' ? (
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
            ) : (
              <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden />
            )}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium text-foreground">{run.label}</span>
              <span className={`text-xs leading-relaxed ${run.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}>
                {run.status === 'running'
                  ? `Üretiliyor · ${elapsed(run.startedAt, now)}`
                  : run.status === 'done'
                    ? 'Hazır, listeye eklendi'
                    : run.error}
              </span>
            </div>
            {run.status !== 'running' && (
              <button
                type="button"
                onClick={() => markRunsSeen([run.id])}
                className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label={`${run.label} bildirimini kapat`}
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A small note on every other panel page while Studio jobs are being made or wait to be seen. */
export function StudioRunsPill({ enabled }: { enabled: boolean }) {
  const { data } = useStudioRuns(enabled)
  const runs = data?.runs ?? []
  const running = runs.filter((r) => r.status === 'running').length
  const ready = runs.filter((r) => r.status === 'done').length
  const failed = runs.filter((r) => r.status === 'failed').length
  if (!enabled || !runs.length) return null

  const text = running
    ? `Stüdyo'da ${running} üretim sürüyor`
    : ready
      ? `Stüdyo'da ${ready} üretim hazır`
      : `Stüdyo'da ${failed} üretim yarıda kaldı`

  return (
    <Link
      href="/panel?b=studio"
      className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-lg hover:bg-secondary"
    >
      {running ? (
        <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
      ) : ready ? (
        <CheckCircle2 className="size-4 text-success" aria-hidden />
      ) : (
        <CircleAlert className="size-4 text-destructive" aria-hidden />
      )}
      {text}
    </Link>
  )
}
