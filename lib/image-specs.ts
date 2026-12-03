/**
 * Recommended pixel sizes for panel image fields, taken from how the site actually draws each image.
 * `fit: 'contain'` = the whole image is shown inside the box (logos); `fit: 'cover'` = the box is filled and the edges are cropped.
 */
export type ImageSpec = {
  w: number
  h: number
  minW: number
  minH: number
  fit: 'contain' | 'cover'
  note: string
}

export const IMAGE_SPECS = {
  sponsorLogo: {
    w: 512,
    h: 256,
    minW: 256,
    minH: 128,
    fit: 'contain',
    note: 'Saydam zeminli PNG, WEBP ya da SVG. Sponsor kartında 160×80 plakada, listelerde küçük kare rozette kırpılmadan gösterilir; logonun etrafında boşluk bırakma.',
  },
  campaign: {
    w: 600,
    h: 600,
    minW: 300,
    minH: 300,
    fit: 'cover',
    note: 'Kampanya kartının solunda kenarları kırpılarak gösterilir; önemli kısmı ve yazıyı ortada tut. Sponsor logosu seçiliyse ortasına basılır.',
  },
  event: {
    w: 800,
    h: 400,
    minW: 600,
    minH: 300,
    fit: 'cover',
    note: 'Etkinlik kartının üstünde kartın genişliğinde, kenarları kırpılarak gösterilir.',
  },
  marketProduct: {
    w: 800,
    h: 600,
    minW: 400,
    minH: 300,
    fit: 'cover',
    note: 'Masaüstünde 4:3, telefonda 2:1 kırpılır; önemli kısmı ortada tut. Sponsor bonusu ürünlerinde sitede bu görsel değil sponsorun logosu gösterilir.',
  },
  slide: {
    w: 1600,
    h: 680,
    minW: 1200,
    minH: 510,
    fit: 'cover',
    note: 'Ana sayfa slaytında kutuyu doldurur, kenarları ekran genişliğine göre kırpılır. Yazı sola geldiği için görselin önemli kısmı sağda olsun.',
  },
  slidePlain: {
    w: 1600,
    h: 680,
    minW: 1200,
    minH: 510,
    fit: 'contain',
    note: '"Sadece görsel" slaytında afiş kırpılmadan tam gösterilir, üstüne yazı basılmaz. Oranı farklıysa kenarlarda boşluk kalır.',
  },
  slideMobile: {
    w: 1000,
    h: 800,
    minW: 750,
    minH: 600,
    fit: 'cover',
    note: 'Telefonda slayt kutusu kareye yakındır; bu görsel orada kullanılır. Boş bırakırsan geniş görselin sağı ve solu kesilir.',
  },
  slidePlainMobile: {
    w: 1000,
    h: 800,
    minW: 750,
    minH: 600,
    fit: 'contain',
    note: 'Telefonda ve sohbet paneli açıkken kareye yakın kutuda kırpılmadan gösterilir. Boş bırakırsan geniş afiş küçülür, altı ve üstü boş kalır.',
  },
  pageHero: {
    w: 1600,
    h: 500,
    minW: 1200,
    minH: 375,
    fit: 'cover',
    note: 'Sayfa başlığının arkasında kutuyu doldurur, kenarları kırpılır; önemli kısmı ortada tut.',
  },
  homeFree: {
    w: 800,
    h: 1000,
    minW: 400,
    minH: 500,
    fit: 'cover',
    note: 'Ana sayfadaki ücretsiz kutularda masaüstünde 4:5 dik, telefonda kare (tek sayıda kutuda ilki 2:1 geniş) kırpılır. Başlık alta yazılır, önemli kısmı ortada ve üstte tut.',
  },
  homePromo: {
    w: 1320,
    h: 480,
    minW: 660,
    minH: 240,
    fit: 'cover',
    note: 'Alt kartın arkasında kartı doldurur; başlık, yazı ve düğme üstüne gelir. Yazı görselde olmasın, önemli kısmı sağda tut.',
  },
  homeResume: {
    w: 1640,
    h: 600,
    minW: 1000,
    minH: 360,
    fit: 'cover',
    note: 'Başlık, etiketler ve düğmeler üstüne gelir, sol tarafı karartılır. Önemli kısmı sağda tut, görselin üstüne yazı koyma.',
  },
  homeTile: {
    w: 800,
    h: 600,
    minW: 540,
    minH: 405,
    fit: 'cover',
    note: 'Günlük kutularda masaüstünde 4:3, telefonda 5:6 dik kırpılır; önemli kısmı ortada tut.',
  },
  gameCover: {
    w: 1200,
    h: 900,
    minW: 600,
    minH: 450,
    fit: 'cover',
    note: 'Oyunun kendi sayfasında ve ana sayfa/lobi kartında 4:3 (telefonda 16:9) kırpılır. Oyun adı site tarafından yazılır, görsele ayrıca yazma; önemli kısmı ortada tut.',
  },
  share: {
    w: 1200,
    h: 630,
    minW: 1200,
    minH: 630,
    fit: 'cover',
    note: 'Link Telegram, WhatsApp, X ya da Facebook’ta paylaşılınca çıkan önizleme görseli. Bu uygulamalar başka orandaki görseli kırpar; yazıyı ortada ve kenarlardan uzak tut.',
  },
  tourStep: {
    w: 720,
    h: 288,
    minW: 360,
    minH: 144,
    fit: 'cover',
    note: 'Site turu kartının üstünde kart genişliğinde, en fazla 144 px yüksekliğinde kırpılarak gösterilir.',
  },
  blogCover: {
    w: 1280,
    h: 720,
    minW: 960,
    minH: 540,
    fit: 'cover',
    note: 'Rehber yazısının başında tam genişlikte gösterilir ve paylaşım önizlemesinde kullanılır.',
  },
} satisfies Record<string, ImageSpec>

function ratioLabel(w: number, h: number) {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const g = gcd(w, h)
  return `${w / g}:${h / g}`
}

export function specLine(spec: ImageSpec) {
  return `Önerilen boyut ${spec.w} × ${spec.h} piksel (${ratioLabel(spec.w, spec.h)}), en az ${spec.minW} × ${spec.minH}. PNG, JPG, WEBP, SVG ya da GIF.`
}

/** What is wrong with an uploaded image of `w` × `h` for this field, or null when it fits. */
export function sizeProblem(spec: ImageSpec, w: number, h: number): string | null {
  if (!w || !h) return null
  if (w < spec.minW || h < spec.minH) {
    return `Görsel ${w} × ${h} piksel, bu alan için küçük: sitede bulanık görünür. En az ${spec.minW} × ${spec.minH} yükle.`
  }
  const want = spec.w / spec.h
  const got = w / h
  const off = Math.max(want / got, got / want)
  if (spec.fit === 'cover' && off > 1.25) {
    return `Görsel ${w} × ${h} piksel; oranı ${ratioLabel(spec.w, spec.h)} değil, sitede kenarlarından fazla kısmı kırpılır. ${spec.w} × ${spec.h} oranında yükle.`
  }
  if (spec.fit === 'contain' && off > 1.6) {
    return `Görsel ${w} × ${h} piksel; oranı ${ratioLabel(spec.w, spec.h)} değil, sitede kırpılmaz ama küçük görünür. Logoyu boşluklarını kesip ${spec.w} × ${spec.h} oranında yükle.`
  }
  return null
}
