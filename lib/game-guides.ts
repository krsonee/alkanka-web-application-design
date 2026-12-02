export type GameGuide = {
  intro: string
  rules: string[]
  tips: string[]
  faq: { q: string; a: string }[]
}

/** General rules of each game, written for search visitors. Site-specific claims stay out unless the code backs them. */
export const GAME_GUIDES: Record<string, GameGuide> = {
  tavla: {
    intro:
      'Tavla iki kişiyle oynanan, zar ve stratejinin birlikte işlediği klasik bir masa oyunudur. Her oyuncunun 15 pulu vardır; amaç bütün pulları kendi evine toplayıp tahtadan herkesten önce çıkarmaktır.',
    rules: [
      'Tahta 24 haneden oluşur. Oyuncular pullarını karşılıklı yönlerde, gelen zarın gösterdiği hane sayısı kadar ilerletir.',
      'İki zarın her biri ayrı bir hamledir. Çift (örneğin dü-beş değil, 5-5) gelirse zar dört kez oynanır.',
      'Üzerinde rakibin iki veya daha fazla pulu olan haneye (kapıya) girilemez. Tek pul duran haneye gelirsen o pulu kırarsın.',
      'Kırılan pul tahtanın ortasına konur ve sahibi önce o pulu rakibin evinden içeri sokmak zorundadır.',
      'Bütün pullar evine girince toplama başlar. Pullarını ilk çıkaran oyunu kazanır; rakip hiç pul çıkaramadıysa bu mars sayılır ve iki puan değerindedir.',
    ],
    tips: [
      'Açılışta 3-1, 4-2 ve 6-1 gelirse evinin önünde kapı al; bunlar en güçlü açılış zarlarıdır.',
      'Tek pul bırakmak zorundaysan, rakibin o pulu vurma ihtimalinin en düşük olduğu haneyi seç.',
      'Rakibin kırık pulu varken evindeki kapı sayısını artırmak, onu oyunun dışında tutar.',
    ],
    faq: [
      { q: 'Tavlada kaç pul vardır?', a: 'Her oyuncunun 15 pulu vardır, tahtada toplam 30 pul bulunur.' },
      { q: 'Tavlada mars ne demek?', a: 'Kazanan oyuncu bütün pullarını çıkardığında rakip hiç pul çıkaramamışsa buna mars denir ve oyun iki puan sayılır.' },
      { q: 'Çift zar gelince ne olur?', a: 'Çift gelen zar dört kez oynanır. Örneğin 4-4 gelirse dört ayrı 4 hamlesi yapılır.' },
      { q: 'Kırılan pul ne zaman oyuna döner?', a: 'Kırılan pulun sahibi, başka bir hamle yapmadan önce o pulu zarla rakibin evinden içeri sokmak zorundadır.' },
    ],
  },
  okey: {
    intro:
      'Okey, Türkiye’nin en sevilen taş oyunudur. 106 taşla dört kişi oynanır; amaç elindeki taşları seri ve per olarak dizip eli ilk bitiren olmaktır.',
    rules: [
      'Oyunda dört renkte 1’den 13’e kadar numaralı taşlar, her birinden ikişer adet ve iki sahte okey bulunur; toplam 106 taş vardır.',
      'Gösterge taşı açılır; göstergenin bir üstü o elin okeyidir ve her taşın yerine geçebilir. Sahte okey, okeyin yerini tutar.',
      'Her tur ortadan ya da soldaki oyuncunun attığı taştan bir taş çekilir, sonra bir taş atılır.',
      'Aynı renkte ardışık en az üç taş seri, aynı sayının farklı renklerinden üç veya dört taş per olur.',
      'On dört taşı da seri ve perlerle dizen oyuncu son taşını ortaya atarak eli bitirir. Yedi çift dizerek de bitirilebilir.',
    ],
    tips: [
      'Gösterge açılır açılmaz okeyin ne olduğunu not et; elindeki okeyi erken harcama.',
      'Rakiplerin attığı taşları takip et; onların hangi seriyi kurduğunu anlamak doğru taşı atmanı sağlar.',
      'Elin dağınıksa çifte gitmeyi düşün; en az beş çiftin varsa bu yol genellikle daha hızlıdır.',
    ],
    faq: [
      { q: 'Okeyde kaç taş vardır?', a: 'Okey 106 taşla oynanır: dört renkte 1-13 arası taşlardan ikişer tane ve iki sahte okey.' },
      { q: 'Okey taşı nasıl belirlenir?', a: 'Açılan gösterge taşının aynı renkteki bir üst sayısı o elin okeyidir. Gösterge 13 ise okey aynı rengin 1’idir.' },
      { q: 'Çifte gitmek ne demek?', a: 'Seri ve per yerine elindeki taşları yedi çift halinde dizip eli bitirmektir.' },
      { q: 'Okey kaç kişi oynanır?', a: 'Klasik okey dört kişiyle oynanır; her oyuncuya başta 14, eli açan oyuncuya 15 taş dağıtılır.' },
    ],
  },
  okey101: {
    intro:
      '101 Okey, klasik okeyin puan hesaplı ve daha taktiksel halidir. Oyuncular ellerindeki taşları masaya açarak puan toplar, açamayan ya da eli bitiremeyen ceza yer.',
    rules: [
      'Taşlar klasik okeydeki gibidir: dört renk, 1-13 arası, ikişer adet ve iki sahte okey.',
      'Eli açmak için seri ve perlerin toplam değeri en az 101 olmalıdır. Çift açmak için en az beş çift gerekir.',
      'El açıldıktan sonra masadaki serilere ve perlere taş işlenebilir.',
      'Eli bitiren oyuncu dışındakiler ellerinde kalan taşların toplamı kadar ceza puanı yazar; hiç açamayan oyuncu sabit ceza alır.',
      'Belirlenen el sayısı sonunda en düşük puana sahip oyuncu kazanır.',
    ],
    tips: [
      'Yüksek taşları erken birleştir; açamazsan elinde kalan büyük sayılar cezanı büyütür.',
      'Masada işlek bir seri varsa uyan taşı tutmak yerine işleyip elini hafiflet.',
      'Okeyi açılış için sakla; 101’e ulaşmanın en kolay yolu odur.',
    ],
    faq: [
      { q: '101 okeyde el açmak için kaç puan gerekir?', a: 'Seri ve perlerin toplamı en az 101 olmalıdır. Çiftle açılacaksa en az beş çift gerekir.' },
      { q: '101 okeyde ceza nasıl hesaplanır?', a: 'El bittiğinde diğer oyuncuların elinde kalan taşların sayı değerleri toplanır ve ceza olarak yazılır.' },
      { q: '101 okey ile normal okey farkı nedir?', a: 'Normal okeyde eli ilk bitiren kazanır; 101 okeyde taşlar masaya açılır, işlenir ve oyun puan toplamıyla biter.' },
    ],
  },
  batak: {
    intro:
      'Batak, 52 kartlık desteyle dört kişi oynanan bir el alma oyunudur. Oyuncular kaç el alacaklarını söyler, koz belirlenir ve söylediği kadar el alamayan batar.',
    rules: [
      'Her oyuncuya 13 kart dağıtılır. Oyuncular sırayla kaç el alabileceklerini söyleyerek ihaleye girer.',
      'İhaleyi en yüksek sayıyla alan oyuncu kozu belirler ve ilk kartı atar.',
      'Yerdeki rengin kartı varsa o renkle oynamak zorunludur. Yoksa koz atılabilir; koz da yoksa herhangi bir kart atılır.',
      'Masadaki en yüksek koz, koz yoksa yerdeki rengin en büyük kartı eli alır.',
      'İhaleyi alan oyuncu söylediği eli tutturamazsa ihale miktarı kadar puan kaybeder.',
    ],
    tips: [
      'İhaleyi elindeki as, papaz ve uzun koz rengine göre söyle; şansa güvenmek batırır.',
      'Kozu erken çekmek, rakiplerin kesme imkânını azaltır.',
      'Hangi kartların oynandığını say; son ellerde kimin hangi rengi bitirdiğini bilmek kazandırır.',
    ],
    faq: [
      { q: 'Batak kaç kişi oynanır?', a: 'Klasik batak dört kişiyle ve 52 kartlık desteyle oynanır.' },
      { q: 'Batakta koz nedir?', a: 'Koz, ihaleyi alan oyuncunun seçtiği renktir. Koz kartı diğer renklerin bütün kartlarını yener.' },
      { q: 'Batmak ne demek?', a: 'İhalede söylediğin kadar el alamazsan batarsın ve söylediğin sayı kadar puan kaybedersin.' },
    ],
  },
  pisti: {
    intro:
      'Pişti, 52 kartla oynanan, hızlı ve hafıza isteyen bir kart oyunudur. Amaç yerdeki kartları toplamak, özellikle tek kart üstüne aynısını atıp pişti yapmaktır.',
    rules: [
      'Her oyuncuya dörder kart dağıtılır, yere de dört kart açılır; en üstteki kart görünür.',
      'Yerdeki en üst kartla aynı sayıda bir kart atarsan yerdeki bütün kartları alırsın.',
      'Vale (J) her zaman yerdeki kartları alır.',
      'Yerde tek kart varken aynısını atıp almak pişti sayılır ve 10 puan getirir; vale ile vale piştisi 20 puandır.',
      'Kartlar bitince her as, vale, sinek ikilisi ve karo onlusu puan getirir; en çok kartı toplayan da ek puan alır.',
    ],
    tips: [
      'Valeyi yerde çok kart biriktiğinde kullan; erken harcamak kayıptır.',
      'Atılan kartları say; aynı sayıdan üçü çıktıysa dördüncüsüyle pişti ihtimali kalmaz.',
      'Yerde tek kart bırakmak rakibe pişti fırsatı verir; mümkünse kalabalık bırak.',
    ],
    faq: [
      { q: 'Piştide kaç puan alınır?', a: 'Normal pişti 10, vale ile vale piştisi 20 puandır. Kartların puanları ve en çok kart toplama puanı el sonunda eklenir.' },
      { q: 'Vale piştide ne işe yarar?', a: 'Vale, yerdeki kart ne olursa olsun bütün kartları toplar.' },
      { q: 'Pişti kaç kişi oynanır?', a: 'Pişti iki veya dört kişiyle oynanır.' },
    ],
  },
  papaz: {
    intro:
      'Papaz kaçtı, elindeki eşleri atıp kartlarını bitirmeye çalıştığın eğlenceli bir kart oyunudur. Oyunun sonunda tek kalan papazı elinde tutan kaybeder.',
    rules: [
      'Desteden bir papaz çıkarılır, böylece bir papaz eşsiz kalır. Kartların hepsi oyunculara dağıtılır.',
      'Oyuncular ellerindeki aynı sayıdaki kart çiftlerini masaya atar.',
      'Sırayla yandaki oyuncunun elinden, kartları görmeden bir kart çekilir. Eş çıkarsa çift masaya atılır.',
      'Kartlarını bitiren oyuncu oyundan güvenle çıkar.',
      'Sonda eşsiz papaz kimde kalırsa o oyuncu kaybeder.',
    ],
    tips: [
      'Papaz elindeyse onu rakibin çekme ihtimalinin yüksek olduğu bir yere koy.',
      'Elindeki kart sayısını az tutmak papazın sende kalma ihtimalini düşürür.',
    ],
    faq: [
      { q: 'Papaz kaçtı nasıl oynanır?', a: 'Elindeki çiftleri atar, sırayla yanındaki oyuncudan kart çekersin. Kartlarını bitiren kurtulur, son papazı tutan kaybeder.' },
      { q: 'Papaz kaçtı kaç kişi oynanır?', a: 'En az iki kişiyle oynanır; dört kişiyle en eğlencelisidir.' },
    ],
  },
  monopoly: {
    intro:
      'Jakopoly, mülk alıp sattığın ve kira topladığın bir emlak masa oyunudur. Zarla tahtada ilerler, arsaları satın alır, ev kurarak rakiplerini iflas ettirmeye çalışırsın.',
    rules: [
      'Oyuncular sırayla iki zar atar ve gelen toplam kadar ilerler.',
      'Sahipsiz bir arsaya gelen oyuncu onu satın alabilir. Başkasının arsasına gelen kira öder.',
      'Aynı renkteki bütün arsalara sahip olan oyuncu ev ve otel kurarak kirayı artırabilir.',
      'Başlangıç noktasından her geçişte para alınır.',
      'Parası biten ve borcunu ödeyemeyen oyuncu iflas eder; son kalan oyuncu kazanır.',
    ],
    tips: [
      'Oyunun başında olabildiğince arsa al; sonradan mülk bulmak zorlaşır.',
      'Bir renk grubunu tamamlamak için takas yap; ev kurulamayan arsalar az kira getirir.',
      'Nakit payı bırak; kirayı ödeyemediğin an iflasa yaklaşırsın.',
    ],
    faq: [
      { q: 'Jakopoly nasıl kazanılır?', a: 'Rakiplerin hepsi iflas edince tahtada kalan son oyuncu kazanır.' },
      { q: 'Ev ne zaman kurulur?', a: 'Aynı renk grubundaki bütün arsalara sahip olduğunda o arsalara ev kurabilirsin.' },
    ],
  },
  bilardo: {
    intro:
      'Bilardo, isteka ile beyaz topa vurarak diğer topları cebe soktuğun bir nişan ve açı oyunudur. Kendi grubundaki topları bitirip siyah 8 topunu en son sokan kazanır.',
    rules: [
      'Masada beyaz top, 1-7 arası düz renkli, 9-15 arası çizgili toplar ve siyah 8 topu bulunur.',
      'Açılıştan sonra ilk sokulan top oyuncunun grubunu (düz ya da çizgili) belirler.',
      'Vuruşta önce kendi grubundan bir topa dokunmak gerekir; aksi faul sayılır.',
      'Beyaz topu cebe sokmak ya da hiçbir topa değdirmemek faul sayılır ve sıra rakibe geçer.',
      'Kendi grubunu bitiren oyuncu 8 topunu sokarak oyunu kazanır. 8 topunu erken sokmak oyunu kaybettirir.',
    ],
    tips: [
      'Vurmadan önce beyaz topun nereye duracağını düşün; iyi pozisyon bir sonraki atışı kolaylaştırır.',
      'Zor bir topu zorlamak yerine rakibe kötü pozisyon bırakan güvenli vuruş yap.',
      'Açıyı hayali bir çizgiyle topun cebe bakan tarafından hesapla.',
    ],
    faq: [
      { q: '8 top bilardo nasıl oynanır?', a: 'Oyuncular düz ya da çizgili topları paylaşır. Kendi grubunu bitiren 8 topunu sokarak kazanır.' },
      { q: 'Bilardoda faul nedir?', a: 'Beyaz topu cebe sokmak, hiçbir topa değmemek ya da önce rakibin topuna vurmak fauldür ve sıra rakibe geçer.' },
      { q: '8 topu erken sokarsam ne olur?', a: 'Kendi grubun bitmeden 8 topunu sokarsan oyunu kaybedersin.' },
    ],
  },
  'kafa-topu': {
    intro:
      'Kafa Topu, iki karakterin kafa ve şutlarla birbirinin kalesine gol atmaya çalıştığı hızlı bir futbol oyunudur. Kısa sürede en çok golü atan maçı alır.',
    rules: [
      'Her oyuncu kendi karakterini sağa sola yürütür, zıplatır ve topa vurur.',
      'Top rakip kaleye girince gol sayılır.',
      'Maç süresi bitince en çok gol atan kazanır.',
    ],
    tips: [
      'Topun yükseldiği anda zıpla; kafa vuruşu yerden şuttan daha sert gider.',
      'Kaleni boş bırakma; rakip kontraya geçtiğinde geri dönmek zordur.',
    ],
    faq: [
      { q: 'Kafa Topu nasıl oynanır?', a: 'Karakterini yürütür, zıplatır ve topa vurarak rakibin kalesine gol atarsın. Süre bitince çok gol atan kazanır.' },
      { q: 'Kafa Topu tek başına oynanır mı?', a: 'Evet, bota karşı tek başına oynayabilirsin.' },
    ],
  },
  'kafa-basketbolu': {
    intro:
      'Kafa Basketbolu, iki karakterin zıplayıp topu potaya atmaya çalıştığı hızlı bir basketbol oyunudur. Süre bitiminde en çok sayı yapan kazanır.',
    rules: [
      'Karakterini yürütür, zıplatır ve topa vurarak rakibin potasına atış yaparsın.',
      'Top potadan geçince sayı yazılır.',
      'Maç süresi bitince en çok sayıya sahip oyuncu kazanır.',
    ],
    tips: [
      'Topu potanın üstüne doğru yumuşak vur; sert vuruş çemberden seker.',
      'Rakip atışa hazırlanırken zıplayıp blok yapmayı dene.',
    ],
    faq: [
      { q: 'Kafa Basketbolu nasıl oynanır?', a: 'Karakterinle zıplayıp topa vurarak rakibin potasına atış yaparsın. Süre bitince çok sayı yapan kazanır.' },
      { q: 'Kafa Basketbolu tek başına oynanır mı?', a: 'Evet, bota karşı tek başına oynayabilirsin.' },
    ],
  },
}

export function guideLd(title: string, guide: GameGuide) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    name: `${title} sık sorulanlar`,
    mainEntity: guide.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }
}
