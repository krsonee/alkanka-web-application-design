import { NextResponse, type NextRequest } from 'next/server'
import { isPanelOwner } from '@/lib/admin-auth'
import { isOfficialPlatform } from '@/lib/social-official-shared'
import { startConnect } from '@/lib/social-official'

export const dynamic = 'force-dynamic'

const back = (req: NextRequest, extra: Record<string, string> = {}) =>
  NextResponse.redirect(new URL(`/panel?${new URLSearchParams({ b: 'social', s: 'resmi', ...extra })}`, req.url))

export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params
  if (!isOfficialPlatform(platform)) return new NextResponse('Bulunamadı', { status: 404 })
  if (!(await isPanelOwner())) return NextResponse.redirect(new URL('/panel', req.url))
  try {
    return NextResponse.redirect(await startConnect(platform, new URL(req.url).origin))
  } catch (e) {
    return back(req, { hata: e instanceof Error ? e.message : 'Bağlantı başlatılamadı.' })
  }
}
