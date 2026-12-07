/**
 * Ordinary emoji with Turkish and English search words. The same words find premium emoji: a premium emoji
 * carries the plain emoji it stands for, so "çiçek" also finds every premium flower.
 */
type Entry = { emoji: string; words: string }
export type EmojiSet = { label: string; items: Entry[] }

const lines = (raw: string): Entry[] =>
  raw
    .trim()
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const at = l.indexOf(' ')
      return { emoji: l.slice(0, at), words: l.slice(at + 1) }
    })

export const EMOJI_SETS: EmojiSet[] = [
  {
    label: 'Sık kullanılan',
    items: lines(`
🔥 ateş alev sıcak yanıyor fire hot
🎉 parti kutlama konfeti tebrik party
🎁 hediye paket sürpriz ödül gift
💰 para çanta zengin kazanç money
💎 elmas mücevher değerli vip diamond
🏆 kupa ödül şampiyon birinci trophy
🚀 roket hızlı uzay yükseliş rocket
⚡ şimşek elektrik hızlı enerji yıldırım
✅ tamam onay doğru tik check
❤️ kalp aşk sevgi kırmızı heart love
👑 taç kral kraliçe vip crown
⭐ yıldız favori star
🌟 parlayan yıldız star
✨ parıltı ışıltı sihir sparkle
💯 yüz tam puan mükemmel hundred
🆕 yeni new
🆓 ücretsiz bedava free
🔝 en üst top
❗ ünlem dikkat önemli
⚠️ uyarı dikkat tehlike warning
📢 duyuru hoparlör megafon anons
📣 megafon duyuru bağır
🔔 zil bildirim bell
`),
  },
  {
    label: 'Yüzler',
    items: lines(`
😀 gülen mutlu yüz smile
😃 gülümseme mutlu sevinç
😄 kahkaha mutlu gülme
😁 sırıtma diş gülme
😆 gülme kahkaha
😅 terli gülme utanç
😂 gülmekten ağlama kahkaha lol
🤣 yerlere yatma gülme rofl
🙂 hafif gülümseme
😉 göz kırpma wink
😊 utangaç gülümseme
😇 melek masum halo
🥰 aşık kalpli sevgi
😍 kalp göz aşık beğendim
🤩 yıldız göz hayran
😘 öpücük öpmek kiss
😋 lezzetli yummy dil
😛 dil çıkarma
😜 çılgın dil göz kırpma
🤪 deli çılgın
🤑 para ağız zengin para kazandım
🤗 sarılma kucaklama hug
🤭 elle ağız kapatma
🤫 sus sessiz gizli
🤔 düşünen hmm şüphe
🤨 kaşı kalkık şüphe
😐 nötr ifadesiz
😏 sırıtma imalı
😒 sıkılmış memnuniyetsiz
🙄 göz devirme
😬 gergin diş
😌 rahat huzurlu
😔 üzgün düşünceli
😴 uyuyan uyku zzz
😷 maske hasta
🤒 ateşli hasta
🤢 mide bulantı
🤮 kusma iğrenç
🥵 sıcak terlemiş
🥶 soğuk donmuş
🤯 beyin patlaması şok
🤠 kovboy şapka
🥳 parti kutlama doğum günü
😎 havalı güneş gözlüğü cool
🤓 inek gözlük
😕 kafası karışık
😟 endişeli
😮 şaşkın ağız açık
😲 hayret şaşkın
😳 utanmış kızarmış şaşkın
🥺 yalvaran tatlı gözler
😢 ağlayan gözyaşı üzgün
😭 hüngür ağlama
😱 korku çığlık şok
😖 sıkıntılı
😣 azim zorlanma
😤 öfke burundan buhar
😡 kızgın öfkeli sinirli
😠 kızgın
🤬 küfür öfke
😈 şeytan gülen
👿 kızgın şeytan
💀 kafatası ölü öldüm
☠️ kurukafa tehlike
💩 kaka
🤡 palyaço
👻 hayalet
👽 uzaylı
🤖 robot bot
😺 gülen kedi
`),
  },
  {
    label: 'El ve insan',
    items: lines(`
👍 beğen başparmak like tamam
👎 beğenme dislike
👏 alkış tebrik bravo
🙌 eller havada kutlama
🙏 dua lütfen teşekkür rica
🤝 tokalaşma anlaşma ortaklık
✌️ zafer barış
🤞 şans çapraz parmak
🤟 seni seviyorum
🤘 rock metal
👌 tamam ok mükemmel
🤌 italyan parmak
👈 sol işaret
👉 sağ işaret burada
👆 yukarı işaret
👇 aşağı işaret buraya
☝️ işaret parmağı
✋ el dur
👋 el sallama selam merhaba bye
🤙 ara beni
💪 kas güç güçlü
🫶 kalp el sevgi
✍️ yazma imza
👀 gözler bakma izliyorum
🧠 beyin akıl zeka
🗣️ konuşan
👤 kişi profil
👥 kişiler grup
🧑‍💻 yazılımcı bilgisayar
🕺 dans eden adam
💃 dans eden kadın
🏃 koşan
🚶 yürüyen
🥷 ninja
🦸 süper kahraman
🧙 büyücü
🎅 noel baba yılbaşı
`),
  },
  {
    label: 'Kalpler ve işaretler',
    items: lines(`
🧡 turuncu kalp
💛 sarı kalp
💚 yeşil kalp
💙 mavi kalp
💜 mor kalp
🖤 siyah kalp
🤍 beyaz kalp
🤎 kahverengi kalp
💔 kırık kalp
❣️ kalp ünlem
💕 iki kalp
💞 dönen kalpler
💓 atan kalp
💗 büyüyen kalp
💖 parlayan kalp
💘 ok kalp
💝 hediye kalp
💌 aşk mektubu
💋 öpücük dudak
💥 patlama çarpışma boom
💫 baş dönmesi yıldız
💦 su damlası ter
💨 rüzgar hız toz
🕳️ delik
💬 konuşma balonu mesaj
💭 düşünce balonu
🔴 kırmızı daire nokta
🟠 turuncu daire
🟡 sarı daire
🟢 yeşil daire nokta canlı
🔵 mavi daire
🟣 mor daire
⚫ siyah daire
⚪ beyaz daire
🟥 kırmızı kare
🟩 yeşil kare
🟦 mavi kare
🔺 kırmızı üçgen
🔻 aşağı üçgen
🔸 turuncu elmas
🔹 mavi elmas
➡️ sağ ok
⬅️ sol ok
⬆️ yukarı ok
⬇️ aşağı ok
↗️ çapraz ok
🔄 yenile döngü
🔁 tekrar
🔙 geri
🔜 yakında soon
✔️ tik onay
❌ çarpı hayır yanlış iptal
❎ çarpı kutu
➕ artı ekle
➖ eksi
❓ soru işareti
❔ beyaz soru
‼️ çift ünlem
⁉️ ünlem soru
🚫 yasak engel
⛔ girilmez dur
🔞 on sekiz yaş +18
♻️ geri dönüşüm
©️ telif
®️ tescilli
™️ marka
#️⃣ diyez numara
0️⃣ sıfır
1️⃣ bir
2️⃣ iki
3️⃣ üç
4️⃣ dört
5️⃣ beş
6️⃣ altı
7️⃣ yedi
8️⃣ sekiz
9️⃣ dokuz
🔟 on
🆗 ok tamam
🆙 yukarı up
🆒 havalı cool
🔥 alev
`),
  },
  {
    label: 'Oyun ve şans',
    items: lines(`
🎰 slot kumar makine casino
🎲 zar tavla şans dice
🃏 joker kart iskambil
🀄 mahjong taş okey
🎴 kart oyunu
♠️ maça kart
♥️ kupa kart
♦️ karo kart
♣️ sinek kart
🎯 hedef dart isabet
🎮 oyun kolu konsol game
🕹️ joystick atari
👾 uzay istilacısı oyun
🎱 bilardo sekiz top
🎳 bowling
🧩 yapboz puzzle
♟️ satranç piyon
🪙 coin madeni para jeton
💵 dolar para banknot
💶 euro para
💷 sterlin para
💴 yen para
💸 uçan para harcama
💳 kredi kartı ödeme
🧾 fiş makbuz
🏦 banka
📈 yükseliş grafik artış kazanç
📉 düşüş grafik
📊 grafik istatistik
🍀 dört yapraklı yonca şans
🎡 dönme dolap çark
🎠 atlıkarınca
🎢 lunapark hız treni
🎪 sirk çadır
🎟️ bilet giriş
🎫 bilet
🏅 madalya
🥇 altın madalya birinci
🥈 gümüş madalya ikinci
🥉 bronz madalya üçüncü
🎖️ askeri madalya
🔮 kristal küre fal
🧿 nazar boncuğu
`),
  },
  {
    label: 'Spor',
    items: lines(`
⚽ futbol top maç gol
🏀 basketbol top
🏈 amerikan futbolu
⚾ beyzbol
🎾 tenis
🏐 voleybol
🏉 ragbi
🏓 masa tenisi pinpon
🏸 badminton
🥊 boks eldiveni
🥋 dövüş karate
⛳ golf
🏒 hokey
🏎️ yarış arabası formula
🏁 dama bayrak yarış bitiş
🚴 bisiklet
🏊 yüzme
🏋️ halter ağırlık
🤸 jimnastik
🏇 at yarışı
⛹️ basketbolcu
🥅 kale gol filesi
🏟️ stadyum
`),
  },
  {
    label: 'Doğa ve çiçek',
    items: lines(`
🌸 kiraz çiçeği sakura çiçek bahar pembe
🌹 gül çiçek kırmızı aşk
🥀 solmuş gül çiçek
🌺 hibiskus çiçek
🌻 ayçiçeği çiçek sarı
🌼 papatya çiçek
🌷 lale çiçek
💐 buket çiçek demeti
🪷 nilüfer lotus çiçek
🪻 sümbül çiçek
💮 beyaz çiçek
🏵️ rozet çiçek
🌱 fide filiz bitki
🌿 yaprak ot bitki
☘️ yonca
🍁 akçaağaç yaprağı sonbahar
🍂 düşen yaprak sonbahar
🍃 rüzgarda yaprak
🌵 kaktüs
🌴 palmiye tatil
🌲 çam ağacı
🌳 ağaç
🎄 yılbaşı ağacı çam noel
☀️ güneş sıcak yaz
🌤️ güneşli bulut
⛅ parçalı bulutlu
☁️ bulut
🌧️ yağmur
⛈️ fırtına şimşek
❄️ kar tanesi soğuk kış
☃️ kardan adam kış
⛄ kardan adam
🌈 gökkuşağı
🌙 hilal ay gece
🌕 dolunay
🌍 dünya avrupa
🌊 dalga deniz
💧 damla su
🌋 yanardağ
🐶 köpek
🐱 kedi
🐭 fare
🐰 tavşan
🦊 tilki
🐻 ayı
🐼 panda
🐨 koala
🐯 kaplan
🦁 aslan
🐮 inek
🐷 domuz
🐸 kurbağa
🐵 maymun
🐔 tavuk
🐧 penguen
🐦 kuş
🦅 kartal
🦉 baykuş
🐺 kurt
🐴 at
🦄 tek boynuzlu at unicorn
🐝 arı
🦋 kelebek
🐢 kaplumbağa
🐍 yılan
🐙 ahtapot
🐟 balık
🐬 yunus
🐳 balina
🦈 köpekbalığı
🐊 timsah
🦖 dinozor
🐉 ejderha
`),
  },
  {
    label: 'Yiyecek ve içecek',
    items: lines(`
🍏 yeşil elma meyve
🍎 kırmızı elma meyve
🍊 portakal meyve
🍋 limon meyve
🍌 muz meyve
🍉 karpuz meyve yaz
🍇 üzüm meyve
🍓 çilek meyve
🍒 kiraz meyve
🍑 şeftali meyve
🥭 mango meyve
🍍 ananas meyve
🥥 hindistan cevizi
🥑 avokado
🍅 domates
🌶️ acı biber
🌽 mısır
🥕 havuç
🍞 ekmek
🥐 kruvasan
🧀 peynir
🍳 yumurta tava kahvaltı
🥓 pastırma
🍔 hamburger
🍟 patates kızartması
🍕 pizza
🌭 sosisli
🥪 sandviç
🌮 taco
🌯 dürüm
🥙 döner
🍝 makarna
🍜 erişte çorba
🍣 suşi
🍤 karides
🍦 dondurma
🍩 donut
🍪 kurabiye
🎂 doğum günü pastası
🍰 pasta dilim
🧁 kek
🍫 çikolata
🍬 şeker
🍭 lolipop
🍯 bal
☕ kahve çay sıcak
🍵 çay
🧃 meyve suyu
🥤 içecek bardak
🍺 bira
🍻 bira kadeh şerefe
🥂 kadeh şampanya şerefe kutlama
🍷 şarap
🥃 viski
🍸 kokteyl
🍾 şampanya şişe kutlama
`),
  },
  {
    label: 'Nesne ve teknoloji',
    items: lines(`
📱 telefon cep mobil
💻 bilgisayar laptop
🖥️ masaüstü ekran
⌨️ klavye
🖱️ fare mouse
📷 kamera fotoğraf
📸 flaşlı kamera
🎥 film kamera
📺 televizyon tv
📻 radyo
🎙️ mikrofon podcast
🎧 kulaklık müzik
🎵 nota müzik
🎶 notalar müzik şarkı
🎤 mikrofon şarkı
🎸 gitar
🎹 piyano
🥁 davul
🔊 yüksek ses hoparlör
🔇 sessiz
📞 telefon ahize
☎️ telefon
⏰ çalar saat alarm
⏳ kum saati bekle
⌛ kum saati süre bitti
⏱️ kronometre süre
🕐 saat bir
📅 takvim tarih
📆 takvim
🗓️ spiral takvim
📌 raptiye sabitle
📍 konum işaret
📎 ataş
✂️ makas
🖊️ kalem
✏️ kurşun kalem
📝 not yaz
📄 sayfa belge
📋 pano liste
📁 klasör
📦 kutu paket kargo
📮 posta kutusu
✉️ zarf mektup mail
📧 e-posta mail
📨 gelen mektup
🔑 anahtar
🗝️ eski anahtar
🔒 kilit kapalı güvenli
🔓 açık kilit
🔐 kilit anahtar
🛡️ kalkan koruma güvenlik
⚔️ kılıç savaş
🔨 çekiç
🛠️ alet tamir
⚙️ dişli ayar
🧲 mıknatıs
🔗 bağlantı link zincir
💡 ampul fikir
🔦 el feneri
🕯️ mum
🧨 dinamit patlayıcı
🎈 balon parti
🎀 kurdele
🎊 konfeti topu
🪄 sihirli değnek
🧸 oyuncak ayı
📚 kitaplar
📖 açık kitap
🏷️ etiket fiyat
🔍 büyüteç ara
🔎 büyüteç
🧭 pusula
🗺️ harita
`),
  },
  {
    label: 'Seyahat ve yer',
    items: lines(`
🚗 araba
🚕 taksi
🚌 otobüs
🚓 polis arabası
🚑 ambulans
🚒 itfaiye
🏍️ motosiklet
🚲 bisiklet
🚂 tren
✈️ uçak seyahat
🛫 kalkış
🚁 helikopter
⛵ yelkenli
🚢 gemi
🏠 ev
🏡 bahçeli ev
🏢 ofis bina
🏨 otel
🏪 market dükkan
🏰 kale şato
🗼 kule
🗽 özgürlük heykeli
🕌 cami
⛪ kilise
🏖️ plaj tatil
🏝️ ada tatil
⛰️ dağ
🏕️ kamp
🎆 havai fişek kutlama
🎇 maytap
🌃 gece şehir
🇹🇷 türkiye bayrak türk
🏳️ beyaz bayrak
🏴 siyah bayrak
🚩 kırmızı bayrak
`),
  },
]

const fold = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çc]/g, 'c')
    .replace(/[ğg]/g, 'g')
    .replace(/[ıi̇i]/g, 'i')
    .replace(/[öo]/g, 'o')
    .replace(/[şs]/g, 's')
    .replace(/[üu]/g, 'u')
    .trim()

/** The emoji with its variation selector removed, so "❤️" and "❤" count as the same emoji. */
export const bareEmoji = (e: string) => e.replace(/\uFE0F/g, '')

const ALL: (Entry & { folded: string })[] = EMOJI_SETS.flatMap((s) => s.items).map((e) => ({ ...e, folded: fold(e.words) }))

/** Ordinary emoji whose words start with what was typed; typing an emoji itself finds that emoji. */
export function searchEmoji(query: string): string[] {
  const q = fold(query)
  if (!q) return []
  const parts = q.split(/\s+/).filter(Boolean)
  const seen = new Set<string>()
  const out: string[] = []
  for (const e of ALL) {
    const words = e.folded.split(/\s+/)
    const hit = bareEmoji(e.emoji) === bareEmoji(query.trim()) || parts.every((p) => words.some((w) => w.startsWith(p)))
    if (hit && !seen.has(e.emoji)) {
      seen.add(e.emoji)
      out.push(e.emoji)
    }
  }
  return out
}

/** The premium emoji that stand for one of the found plain emoji, or match the typed emoji. */
export function premiumMatches<T extends { emoji: string }>(premium: T[], query: string): T[] {
  const q = query.trim()
  if (!q) return []
  const plain = new Set(searchEmoji(q).map(bareEmoji))
  plain.add(bareEmoji(q))
  return premium.filter((p) => [...bareEmoji(p.emoji)].some((ch) => plain.has(ch)) || plain.has(bareEmoji(p.emoji)))
}
