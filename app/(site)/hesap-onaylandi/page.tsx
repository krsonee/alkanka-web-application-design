import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Hesap onayı',
  robots: { index: false, follow: false },
}

export default async function AccountVerifiedPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  const failed = Boolean(error)

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 px-4 py-16 text-center">
      <Image
        src={failed ? '/images/mascots/jako.png' : '/images/mascots/jako-merhaba.png'}
        alt="AL KANKA maskotu Jako"
        width={160}
        height={160}
        className="h-40 w-40 rounded-full object-cover object-top"
      />
      <h1 className="font-display text-2xl font-bold text-balance">
        {failed ? 'Bu onay bağlantısı geçersiz' : 'Hesabın aktif, hoş geldin kanka'}
      </h1>
      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
        {failed
          ? 'Bağlantının süresi dolmuş ya da daha önce kullanılmış olabilir. Giriş yapmayı dene; hesabın henüz onaylanmadıysa sana yeni bir onay bağlantısı göndeririz.'
          : 'E-posta adresin onaylandı ve giriş yaptın. Görevlerini al, oyunlara katıl, coin topla.'}
      </p>
      <Link
        href={failed ? '/#giris' : '/'}
        className="inline-flex h-11 items-center rounded-lg bg-primary px-6 text-sm font-bold text-primary-foreground"
      >
        {failed ? 'Giriş yap' : 'Ana sayfaya git'}
      </Link>
    </main>
  )
}
