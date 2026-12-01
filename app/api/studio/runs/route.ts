import { NextResponse, type NextRequest } from 'next/server'
import { rejectCrossSite } from '@/lib/same-origin'
import { getRun, listRuns, markSeen } from '@/lib/studio-runs'

const EXPIRED = { error: 'Oturum süresi doldu, tekrar giriş yap.' }
const NO_STORE = { 'Cache-Control': 'no-store' }

export async function GET(request: NextRequest) {
  const id = Number.parseInt(request.nextUrl.searchParams.get('id') ?? '', 10)
  if (Number.isFinite(id)) {
    const run = await getRun(id)
    if (run === 'denied') return NextResponse.json(EXPIRED, { status: 401 })
    if (!run) return NextResponse.json({ error: 'Bu üretim bulunamadı.' }, { status: 404 })
    return NextResponse.json({ run }, { headers: NO_STORE })
  }
  const runs = await listRuns()
  if (!runs) return NextResponse.json(EXPIRED, { status: 401 })
  return NextResponse.json({ runs }, { headers: NO_STORE })
}

export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSite(request)
  if (crossSite) return crossSite
  const body = (await request.json().catch(() => null)) as { seen?: unknown } | null
  const ids = Array.isArray(body?.seen) ? body.seen.map((v) => Number(v)) : []
  if (!(await markSeen(ids))) return NextResponse.json(EXPIRED, { status: 401 })
  return NextResponse.json({ ok: true })
}
