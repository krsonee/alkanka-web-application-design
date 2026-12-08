import { NextResponse, type NextRequest } from 'next/server'
import { getPanelSession } from '@/lib/admin-auth'
import { logPanel } from '@/lib/panel-log'
import { OFFICIAL_LABEL, isOfficialPlatform } from '@/lib/social-official-shared'
import { finishConnect } from '@/lib/social-official'

export const dynamic = 'force-dynamic'

const back = (req: NextRequest, extra: Record<string, string>) =>
  NextResponse.redirect(new URL(`/panel?${new URLSearchParams({ b: 'social', s: 'resmi', ...extra })}`, req.url))

export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params
  if (!isOfficialPlatform(platform)) return new NextResponse('Bulunamadı', { status: 404 })
  const session = await getPanelSession()
  if (!session?.isOwner) return NextResponse.redirect(new URL('/panel', req.url))
  const q = req.nextUrl.searchParams
  const denied = q.get('error_description') ?? q.get('error_reason') ?? q.get('error')
  if (denied) return back(req, { hata: `${OFFICIAL_LABEL[platform]} izni verilmedi: ${denied.slice(0, 160)}` })
  const code = q.get('code')
  const state = q.get('state')
  if (!code || !state) return back(req, { hata: 'Platformdan bağlantı kodu gelmedi.' })
  try {
    const name = await finishConnect(platform, code, state, new URL(req.url).origin, session.username)
    await logPanel('social', 'Resmi hesap bağlandı', OFFICIAL_LABEL[platform], name)
    return back(req, { baglandi: platform })
  } catch (e) {
    return back(req, { hata: e instanceof Error ? e.message : 'Bağlantı kurulamadı.' })
  }
}
