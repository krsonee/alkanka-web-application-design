import { jsonLd, pageMeta, SITE_URL } from '@/lib/seo'
import { recordPath } from '@/lib/record-links'
import { EditableHero } from '@/components/alkanka/editable-hero'
import { TournamentLive } from '@/components/alkanka/arena/tournament-live'
import { siteTournaments } from '@/lib/tournaments-site'

export const metadata = pageMeta('turnuvalar')

export default async function TournamentsPage() {
  const list = await siteTournaments().catch((error) => {
    console.error('[tournaments] liste okunamadı', error)
    return []
  })

  return (
    <>
      <EditableHero
        slug="turnuvalar"
        compact
        image="/images/heroes/turnuvalar.png"
        highlights={['Tavla · Okey · Bilardo', 'Canlı eşleşme ağacı', 'Ödül havuzu']}
        eyebrow="Turnuvalar"
        title="Kanka turnuvaları"
        description="Kaydol, masana gir, ödülünü al. Eleme, lig ve puan ligi turnuvaları bu sayfada açılır."
        pose="kazandi"
        speech="Masada görüşürüz kanka!"
      />
      {list.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'AL KANKA turnuvaları',
            itemListElement: list.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.title, url: `${SITE_URL}${recordPath('turnuva', t.id)}` })),
          })}
        />
      )}
      <TournamentLive initial={list} />
    </>
  )
}
