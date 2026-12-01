/** A Studio job that runs on the server after the request that started it has been answered. */
export type RunArea = 'generate' | 'animate' | 'motion'
export type StudioRunStatus = 'running' | 'done' | 'failed'

export type StudioRun = {
  id: number
  area: RunArea
  label: string
  status: StudioRunStatus
  error: string
  startedAt: string
  finishedAt: string | null
}

export type StudioRunDetail = StudioRun & { result: Record<string, unknown> | null }

/** Longer than any route's time limit (300 s), so a run still marked running after it was cut off. */
export const RUN_STALE_MINUTES = 7

const ANIMATE_LABELS: Record<string, string> = {
  gif: 'Işıklı GIF',
  aigif: 'Hareketli GIF',
  video: 'Video',
  tgsticker: 'Sallanan sticker',
  tgmotion: 'Hareketli sticker',
  tgicon: 'Sticker simgesi',
}

export function generateLabel(body: Record<string, unknown>) {
  if (body.retext === true) return 'Yazı değişikliği'
  const kind = body.kind === 'sticker' ? 'Sticker' : 'Banner'
  if (body.parentId != null && body.parentId !== '') return `${kind} revizesi`
  return typeof body.format === 'string' && body.format ? `${kind} · ${body.format}` : kind
}

export function animateLabel(body: Record<string, unknown>) {
  return ANIMATE_LABELS[String(body.mode)] ?? 'Hareketlendirme'
}

export function motionLabel(body: Record<string, unknown>) {
  return typeof body.size === 'string' && body.size ? `Hareketli banner · ${body.size}` : 'Hareketli banner'
}
