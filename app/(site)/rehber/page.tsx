import Link from 'next/link'
import { PageHero } from '@/components/alkanka/page-hero'
import { listPosts } from '@/lib/blog'
import { jsonLd, pageMeta, SITE_URL } from '@/lib/seo'

export const metadata = pageMeta('rehber')
export const revalidate = 600

export default async function GuidePage() {
  const posts = await listPosts()
  return (
    <>
      {posts.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'AL KANKA rehberleri',
            itemListElement: posts.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: `${SITE_URL}/rehber/${p.slug}` })),
          })}
        />
      )}
      <PageHero
        compact
        eyebrow="Rehber"
        title="Bonus ve promo rehberleri"
        description="Bonus, promo kod ve kampanyalardan en iyi şekilde nasıl yararlanacağını adım adım anlatıyoruz."
        image="/images/heroes/sss.png"
      />
      {posts.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm leading-relaxed text-muted-foreground">
          İlk rehberler yakında burada.
        </p>
      ) : (
        // Phones: a short row per guide, the cover as a square thumbnail on the left.
        <ul className="grid gap-4 max-sm:gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {posts.map((p) => (
            <li key={p.id}>
              <Link
                href={`/rehber/${p.slug}`}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary max-sm:flex-row max-sm:active:bg-secondary/60"
              >
                {p.cover && (
                  // eslint-disable-next-line @next/next/no-img-element -- admin-provided cover URL
                  <img src={p.cover} alt="" loading="lazy" className="aspect-video w-full object-cover max-sm:aspect-square max-sm:w-28 max-sm:shrink-0" />
                )}
                <div className="flex min-w-0 flex-col gap-2 p-4 max-sm:justify-center max-sm:gap-1 max-sm:p-3">
                  <h2 className="text-pretty font-semibold leading-snug text-card-foreground max-sm:line-clamp-3 max-sm:text-sm">{p.title}</h2>
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground max-sm:line-clamp-2 max-sm:text-xs">{p.excerpt}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
