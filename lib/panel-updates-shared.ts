/**
 * Panel announcements for staff: every update, improvement, fix and removal shipped to the site or
 * the panel. New entries go to the TOP of `PANEL_UPDATES` with a unique, never-reused `id`; the id is
 * what marks an entry read for each staff account, so changing it makes the entry unread again.
 */

const MAX_TRANSFER_GIFT_TEXT = '100.000'

export type UpdateKind = 'yeni' | 'gelistirme' | 'duzeltme' | 'kaldirildi'

export type PanelUpdate = {
  id: string
  /** Release day, Türkiye time, `YYYY-MM-DD`. */
  date: string
  kind: UpdateKind
  /** The panel or site area it concerns. */
  area: string
  title: string
  /** One or two sentences shown on the closed card. */
  summary: string
  /** Exact numbers and limits, each with where it is changed. Shown first when the entry is opened. */
  facts?: { label: string; value: string }[]
  /** Full explanation, one paragraph per item. */
  body: string[]
  /** Setup or usage, in order. Only for things staff have to do. */
  steps?: string[]
  /** Points that need attention: limits, what is not affected, what staff must not do. */
  notes?: string[]
  /** Where it lives in the panel. */
  where?: { label: string; href: string }
  /** Security or money related: shown with an extra mark. */
  important?: boolean
}

export const UPDATE_KINDS: Record<UpdateKind, { label: string; plural: string }> = {
  yeni: { label: 'Yeni özellik', plural: 'Yeni özellikler' },
  gelistirme: { label: 'Geliştirme', plural: 'Geliştirmeler' },
  duzeltme: { label: 'Düzeltme', plural: 'Düzeltmeler' },
  kaldirildi: { label: 'Kaldırıldı', plural: 'Kaldırılanlar' },
}

export const PANEL_UPDATES: PanelUpdate[] = [
  {
    id: '2026-12-27-sayfa-kaymasi',
    date: '2026-12-27',
    kind: 'duzeltme',
    area: 'Site',
    title: 'Sayfa açılırken içeriğin aşağı kayması düzeltildi',
    summary:
      'Sayfa açıldıktan sonra üstteki Telegram şeridi ve "Son kazananlar" şeridi ekleniyor, bütün içerik aşağı itiliyordu. Bu kayma Google\'ın sayfa deneyimi puanını (CLS) düşürüyordu. Artık iki şeridin yeri baştan ayrılıyor.',
    facts: [
      { label: 'Kayma puanı', value: 'Önce 0,14 (her sayfada). Google\'ın iyi sınırı 0,10 (kodda sabit değil, Google ölçüsü).' },
      { label: 'Telegram şeridi', value: 'Metin, buton ve tekrar gösterme günü yine panelden: Telegram şeridi ayarları. Kapatan ziyaretçide şerit ilk açılışta hiç görünmez.' },
    ],
    body: [
      'Ziyaretçi bir değişiklik fark etmez; sadece sayfa açılırken zıplama olmaz.',
      'Telegram kanalına katıldığı doğrulanan üyede şerit yine kısa bir an görünüp kapanabilir, çünkü bu bilgi sayfa açıldıktan sonra sorulur.',
    ],
  },
  {
    id: '2026-12-13-studyo-emoji-paketi',
    date: '2026-12-13',
    kind: 'yeni',
    area: 'Stüdyo',
    title: 'Stüdyo\'da Telegram premium emoji paketi üretme ve yükleme',
    summary:
      'Stüdyo → "Emoji paketi" sekmesinde logo ya da yazı 100x100 parçalara bölünür, maskot ve ikonlar tek tek emoji olur. Her parça beyaz ve karanlık temada ölçülür. Paket botla doğrudan Telegram\'a yüklenir.',
    facts: [
      { label: 'Emoji boyutu', value: '100x100 px (Telegram kuralı, kodda sabit).' },
      { label: 'Dosya sınırı', value: 'Parça başına en fazla 64 KB. Hareketsiz: WEBP, hareketli: WEBM VP9, 2 sn döngü, 30 kare/sn (kodda sabit).' },
      { label: 'Parça sayısı', value: 'Stüdyo → Emoji paketi → "Parça sayısı". 0 = otomatik, en fazla 40.' },
      { label: 'Tek seferde görsel', value: 'En fazla 24 görsel, toplam 4 MB (kodda sabit).' },
      { label: 'Paket kapasitesi', value: 'Bir pakete en fazla 200 emoji (Telegram kuralı). Fazlası için yeni paket aç.' },
      { label: 'Ücret', value: 'Ücretsiz. Model kullanılmaz, Stüdyo aylık tavanından düşmez.' },
    ],
    body: [
      'Yazının ya da logonun saydam PNG\'sini yükle ve "Yazıyı parçalara böl"ü seç. Maskot yüzleri ve ikonlar için "Her görsel bir emoji"yi seç. Düz renkli arka plan kendiliğinden silinir.',
      '"İki temada görünürlük" Otomatik iken her parça beyaz ve karanlık temada ayrı ayrı ölçülür. Kaybolan temaya ince bir halka eklenir (beyaz temada kaybolana koyu, karanlık temada kaybolana açık, ikisinde de kaybolana çift halka). Önizleme iki temayı yan yana gösterir.',
      'Hareket olarak Parıltı, Dalga, Zıplama ya da Nabız seçilebilir. Bütün parçalar aynı anda oynar, yazı hareket ederken de tek parça okunur.',
      'Her parçaya bir emoji yaz (Premium olmayanlar bunu görür). Botu ve paket sahibini (@kullanıcı adı ya da sayı ID) seç, başlık ve kısa adı yaz, "Paketi oluştur"a bas. Var olan pakete eklemek için "Var olan pakete ekle"yi seç.',
    ],
    notes: [
      'Paket sahibi seçilen bota önce bir kez /start yazmış olmalı; yoksa Telegram paketi açmaz.',
      'Paket adı kendiliğinden _by_<botadı> ile biter. Pakete sonradan sadece aynı bot ekleyebilir.',
      'Renkler Telegram temasına göre boyanmaz (needs_repainting kapalı), iki temada da aynı renkte görünür.',
      'Yüklenen paket Telegram → Premium emoji listesine de eklenir; postlarda kullanılabilir. Gerçek Telegram yüklemesi henüz denenmedi.',
    ],
    where: { label: 'Stüdyo → Emoji paketi', href: '/panel?b=studio' },
  },
  {
    id: '2026-12-13-sticker-kenar-varsayilan-kapali',
    date: '2026-12-13',
    kind: 'duzeltme',
    area: 'Stüdyo',
    title: 'Sticker üretiminde beyaz kenar artık varsayılan olarak kapalı',
    summary:
      'Stüdyo\'da sticker üretirken "Beyaz kenar çizgisi ekle" kutusu artık işaretsiz gelir. Sticker beyaz kenar olmadan, çizildiği gibi çıkar.',
    facts: [
      { label: 'Beyaz kenar (varsayılan)', value: 'Kapalı. Stüdyo → Üret → Sticker formu → "Beyaz kenar çizgisi ekle" kutusundan açılır.' },
      { label: 'Kenar kalınlığı', value: 'Kutu işaretlenirse her yerde aynı kalınlıkta basılır. Kalınlık kodda sabittir.' },
    ],
    body: [
      'Önceden kutu işaretli geldiği için her sticker\'a kendiliğinden beyaz kenar basılıyordu. Kutu artık işaretsiz gelir; işaretlenmediği sürece sunucu da kenar basmaz ve görsel modele kenarsız çizmesi söylenir.',
      'Beyaz kenar isteyen ekip arkadaşı kutuyu her üretimde işaretleyebilir. Revizede eski sticker\'ın kenarı neyse o korunur.',
    ],
    notes: [
      'Daha önce üretilmiş stickerlar değişmez.',
      'Kenarsız stickerda koyu renkli yazı Telegram\'ın koyu temasında zor okunabilir; yazılı stickerda açık renk yazı tercih edin.',
    ],
    where: { label: 'Stüdyo → Üret', href: '/panel?b=studio' },
  },
  {
    id: '2026-12-13-studyo-yeni-modeller',
    date: '2026-12-13',
    kind: 'yeni',
    area: 'Stüdyo',
    title: 'Stüdyo: 14 yeni görsel ve video modeli (Nano Banana 3 dahil)',
    summary: 'Sticker, emoji, banner ve GIF üretimi için en yeni yapay zekâ modelleri Stüdyo\'nun model seçicisine eklendi.',
    body: [
      'Google\'ın yeni görsel modelleri: Nano Banana 3 ve Nano Banana 2.1. İkisi de Google hesabı bağlamadan çalışır; Nano Banana Pro\'dan daha ucuzdur.',
      'Diğer yeni görsel modelleri: GPT Image 2.6 Sunburst ve Flare (OpenAI), FLUX 3.1 Image ve FLUX 3 Klein (Black Forest Labs), MAI-Image 2.7 ve 2.7 Flash (Microsoft), MiniMax H3 Image, Recraft V4.1 Flash V2.',
      'Yeni video modelleri: FLUX 3.1 Video, HappyWan ve HappyWan Prime (Alibaba), Grok Imagine Video 1.5 Lite.',
      'Toplu sticker ve emoji için ucuz seçenekler: Recraft V4.1 Flash V2, FLUX 3 Klein, MAI-Image 2.7 Flash, MiniMax H3 Image. Kalite için: GPT Image 2.6 Sunburst, FLUX 3.1 Image. Hareketli sticker ve GIF için ucuz seçenek: Grok Imagine Video 1.5 Lite.',
      'Kullanım: Stüdyo → Üret → formda "Model" seçicisinden modeli seçin; her modelin kendi boyut, kalite ve oran ayarları seçicinin altında çıkar. Model seçilmezse eskisi gibi varsayılan model çalışır.',
      'Microsoft modelleri için kendi API anahtarınızı aynı ekrandaki "Sağlayıcı anahtarları" bölümünden girebilirsiniz (sadece ana yönetici).',
    ],
    facts: [
      { label: 'Nano Banana 3 ve 2.1 görsel başı tutar', value: '1K 0,0336 $; 2K 0,0504 $; 4K 0,1134 $ (kodda sabit, AI Gateway liste fiyatı; Nano Banana Pro 0,1344-0,24 $)' },
      { label: 'Görsel başı tahmini tutar', value: 'Recraft Flash V2 0,007 $; FLUX 3 Klein 0,009-0,014 $; FLUX 3.1 0,015-0,065 $; MAI Flash ve MiniMax H3 0,03 $; MAI 2.7 0,08 $; GPT Image 2.6 0,02-0,21 $ (kodda sabit, AI Gateway liste fiyatları)' },
      { label: 'Video saniye başı tutar', value: 'Grok 1.5 Lite 0,02-0,03 $; FLUX 3.1 Video 0,06-0,11 $; HappyWan 0,05-0,20 $; HappyWan Prime 0,068-0,28 $ (kodda sabit)' },
      { label: 'Aylık harcama tavanı', value: 'Değişmedi; Stüdyo → ayarlar → aylık tavan (sadece ana yönetici)' },
    ],
  },
  {
    id: '2026-12-11-destek-menusu-site-sponsorlari',
    date: '2026-12-11',
    kind: 'duzeltme',
    area: 'Telegram',
    title: 'Destek menüsü: sitedeki yeni sponsorlar kendiliğinden çıkar',
    summary: 'Destek botunun /start menüsü ve paneldeki Destek menüsü ekranı artık sitenin Sponsorlar bölümündeki açık sponsorları da otomatik listeler.',
    body: [
      'Önceden menüde sadece Telegram Merkezi → Destek → Sponsorlar listesinde grubu tanımlı sponsorlar çıkıyordu; siteye eklenen Casibow ve Betifa bu yüzden görünmüyordu.',
      'Artık sitede açık olan her sponsor menüde kendiliğinden çıkar. Kapatılan sponsor listeden düşer.',
      'Grubu tanımlı olmayan sponsor için açılan talepler Alkanka yetkili grubuna gider. Sponsorun kendi grubunu bağlamak için: Telegram Merkezi → Destek → Sponsorlar.',
      'Düğmenin yazısı, rengi, emojisi, sırası ve gizlenmesi yine Telegram → Koruma & destek → Destek menüsü ekranından ayarlanır.',
    ],
    facts: [
      { label: 'Menüde en fazla sponsor', value: '40 (kodda sabit)' },
      { label: 'Listeye giren sponsor', value: 'Sitede açık olanlar + Destek listesindeki gruplu sponsorlar (site sponsorları Büyüme → Sponsorlar ekranında açılır/kapatılır)' },
    ],
  },
  {
    id: '2026-12-08-turnuva-kazananlar-tur-duyurusu',
    date: '2026-12-08',
    kind: 'yeni',
    area: 'Turnuvalar',
    title: 'Turnuva: kazananlar ve çeyrek final / yarı final / final duyuruları',
    summary: 'Çeyrek final, yarı final ve final açılınca Telegram\'da otomatik duyuru gider. Turnuva bitince kazananlar katılanlara DM ile ve sohbet grubunda duyurulur; ana kanal postunu panelden görselle siz atarsınız.',
    body: [
      'Çeyrek final, yarı final ve final açıldığında ana kanala ve sohbet grubuna kendiliğinden "… başladı" duyurusu gider; mesajda kalan oyuncu sayısı ve eşleşmeler yazar.',
      'Turnuva bitince şampiyon ve ödül alan bütün sıralar katılanlara Telegram DM\'i ve sohbet grubuna kendiliğinden gider.',
      'Ana kanal postu bilerek kendiliğinden gitmez, görselle siz atarsınız: Oyunlar → Turnuvalar → biten turnuvanın kartı → "Telegram\'da duyur" → "Kazananlar" → "Görsel, video, buton ekleyip düzenle". Post Merkezi kazanan listesiyle hazır açılır, görseli ekleyip gönderirsiniz.',
      'Gönderilen her duyuru kartın altındaki kayıtta "otomatik" ya da gönderenin adıyla görünür.',
    ],
    facts: [
      { label: 'Kendiliğinden duyurulan turlar', value: 'Çeyrek final, Yarı final, Final (kodda sabit). İlk tur "Turnuva başladı" duyurusudur, ikinci kez gitmez.' },
      { label: 'Tur duyurusundaki eşleşme', value: 'En fazla 8 maç yazılır, fazlası "ve N maç daha" (kodda sabit).' },
      { label: 'Kazananlar duyurusundaki sıra', value: 'En fazla 16 sıra yazılır, fazlası "ve N kişi daha" (kodda sabit). Sıralar ve tutarlar turnuvanın ödeme kaydından okunur.' },
      { label: 'Aynı duyurunun tekrarı', value: '2 dakika içinde aynı tür ikinci kez gitmez (kodda sabit).' },
    ],
  },
  {
    id: '2026-12-08-turnuva-hatirlatma',
    date: '2026-12-08',
    kind: 'yeni',
    area: 'Turnuvalar',
    title: 'Turnuva başlamadan 15 ve 5 dakika önce otomatik hatırlatma',
    summary: 'Kayıtları açık bir turnuvanın başlamasına 15 dakika ve 5 dakika kala, katılan her üyeye otomatik hatırlatma gider: sitedeki mesaj kutusuna, cihaz bildirimine ve Telegram DM\'ine (turnuva sayfası butonuyla).',
    facts: [
      { label: 'Ne zaman', value: 'Başlangıca 15 dk ve 5 dk kala (kodda sabit)' },
      { label: 'Kime', value: 'Sadece o turnuvaya kayıtlı üyeler' },
      { label: 'Kaç kez', value: 'Her hatırlatma turnuva başına bir kez; geç fark edilirse sadece yakın olan (5 dk) gider' },
      { label: 'Aç / kapat', value: 'Ayar yok, her turnuvada kendiliğinden çalışır' },
    ],
    body: [
      'Hatırlatma, sitede gezen ziyaretçiler olduğunda çalışan arka plan işiyle gider; site o dakikalarda tamamen boşsa bir sonraki ziyaretle gider.',
      'Başlangıçta "Turnuva maçın hazır" bildirimi ve üst turlardaki bildirimler eskisi gibi gitmeye devam eder.',
    ],
    where: { label: 'Turnuvalar', href: '/panel?b=games' },
  },
  {
    id: '2026-12-08-sponsor-adi-soru',
    date: '2026-12-08',
    kind: 'duzeltme',
    area: 'Telegram',
    title: 'Sponsor adı geçen sorulara artık giriş kartı gitmiyor',
    summary: 'Bot, içinde sponsor adı geçen her mesaja giriş kartıyla cevap veriyordu; "Makrobeti nasıl onaylıyoruz" gibi sorulara da giriş butonu atıyordu. Artık kart sadece mesaj o sponsorun adını ya da adresini soruyorsa gider.',
    facts: [
      { label: 'Kart gider', value: '"Makrobet", "Makrobet giriş", "Makrobet güncel adres", "Makrobet açılmıyor", "Makrobet link atar mısın"' },
      { label: 'Kart gitmez', value: '"Makrobeti nasıl onaylıyoruz", "Makrobet bonusu ne", "Makrobette çekim yaptım gelmedi"' },
      { label: 'En uzun mesaj', value: '8 kelime (kodda sabit); daha uzun mesaj soru sayılır' },
      { label: 'Aç / kapat', value: 'Telegram Merkezi → Grup ayarları → Oto Cevap → "Sponsor adı yazılınca o sponsorun butonu gitsin"' },
    ],
    body: [
      'Ayarda değişiklik gerekmez; kural kendiliğinden işler.',
      'Sorulara cevap vermek istediğin konular için Oto Cevap → "Kendi kuralların" sekmesinden kural ekle (örneğin "onay" kelimesine hesap bağlama anlatımı). Kendi kuralın sponsor adından önce çalışır.',
    ],
    where: { label: 'Oto Cevap', href: '/panel?b=telegram&s=hub' },
  },
  {
    id: '2026-12-08-sosyal-resmi-hesaplar',
    date: '2026-12-08',
    kind: 'yeni',
    area: 'Sosyal medya',
    title: 'Instagram, YouTube ve X resmi hesap bağlama',
    summary: 'Sosyal medya bölümüne "Resmi hesaplar" sekmesi eklendi. Alkanka\'nın Instagram, YouTube ve X hesapları platformların resmi giriş yoluyla panele bağlanır. Bu adım henüz hiçbir şey paylaşmaz; otomatik üretim ve onay kuyruğu sonraki adımlarda gelecek.',
    facts: [
      { label: 'Kim görür', value: 'Sadece ana yönetici (kodda sabit)' },
      { label: 'Bağlantı isteğinin süresi', value: '10 dakika (kodda sabit); süre dolarsa "Hesabı bağla"ya yeniden basılır' },
      { label: 'YouTube test bağlantısı', value: 'Google izin ekranı "Test" durumundayken 7 günde bir düşer (Google kuralı); "Uygulamayı yayınla" ile biter' },
    ],
    body: [
      'Sosyal medya → "Resmi hesaplar" sekmesinde her platformun kartında "Nasıl kurulur?" adımları ve kopyalanacak yönlendirme adresi vardır.',
      'Platformun geliştirici sitesinde uygulama açılır, yönlendirme adresi birebir yapıştırılır, verilen uygulama kimliği ve gizli anahtar karta girilip "Kaydet"e basılır.',
      'Sonra "Hesabı bağla"ya basılır ve açılan platform sayfasında Alkanka\'nın resmi hesabıyla izin verilir. Kartta "Bağlı: @hesap" yazar.',
      'Şifre istenmez ve kaydedilmez. Platformun verdiği erişim anahtarı şifreli saklanır, süresi dolmadan kendiliğinden yenilenir. "Bağlantıyı kes" anahtarı siler.',
    ],
    notes: [
      'Instagram\'da post atma izni Meta uygulama incelemesinden geçmeden açılmaz. YouTube\'da Google API denetimi bitene kadar yüklenen videolar gizli kalır. X\'te post atmak için ücretli API paketi gerekebilir.',
    ],
    where: { label: 'Sosyal medya', href: '/panel?b=social&s=resmi' },
  },
  {
    id: '2026-12-08-sponsor-turnuva-katilim-adimlari',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Turnuvalar',
    title: 'Sponsor turnuvasında katılım adımları pencerede',
    summary: 'Sponsor turnuvasında "Katıl"a basan üyenin bir adımı eksikse uzun kırmızı yazı yerine adım adım bir pencere açılır: 18 yaş onayı, sponsor hesabını bağlama, affiliate taşıma ve en sonda turnuvaya katılma.',
    facts: [
      { label: 'Adım sırası', value: '18 yaş onayı → hesabını bağla → affiliate taşı → turnuvaya katıl (kodda sabit)' },
      { label: 'Affiliate adımı', value: 'Panelde Telegram → Destek → "Affiliate taşıma" kapalıysa sorulmaz' },
    ],
    body: [
      'Pencerede üye sponsor kullanıcı adını yazar ve "Hesabımı bağla"ya basar; kayıt panelde Sponsor hesap onayına onay bekleyen olarak düşer.',
      'Hesap onayını beklerken üye bir sonraki adıma geçer: "Taşıma talebini hazırla" talebi hazırlar, "Destek botunda gönder" Telegram destek botunu açar ve talep yetkili grubuna gider.',
      'İki onay da gelince pencerede "Turnuvaya katıl" düğmesi açılır. Onay bekleyen adım "Onay bekliyor" yazar, "Durumu yenile" güncel durumu getirir.',
      'Adımları zaten tamamlamış üyeye pencere hiç açılmaz, doğrudan kaydolur. Onayları ekip verir: Sponsor hesap onayı ve Affiliate taşıma ekranlarında "Taşındı".',
    ],
    where: { label: 'Turnuvalar', href: '/panel?b=games' },
  },
  {
    id: '2026-12-08-dm-menu-turnuva-sayaci',
    date: '2026-12-08',
    kind: 'duzeltme',
    area: 'Market ve site menüsü',
    title: 'Market ürününde DM menüsü açılıyor; sitede turnuva sayacı',
    summary: 'Market ürün kartındaki gönder düğmesinin menüsü artık kartın içinde kesilmiyor. Sitenin sol menüsünde Turnuvalar ile Sıralama yer değiştirdi ve katılınmamış açık turnuva sayısı gösteriliyor.',
    facts: [
      { label: 'Sayaçta görünen en büyük sayı', value: '9 (fazlası 9+ yazar, kodda sabit; Görevler sayacıyla aynı)' },
      { label: 'Sayacın yenilenmesi', value: '90 saniyede bir ve sayfaya dönünce (kodda sabit)' },
    ],
    body: [
      'Market → ürün kartı → gönder (kağıt uçak) düğmesine basınca açılan "Yeni ürün eklendi / Yeni stok geldi / Az kaldı, kaçırma" menüsü önceden kartın alt kenarında kesiliyor ve tıklanmıyordu. Menü artık sayfanın üst katmanında açılır, ekranın altına sığmazsa yukarı doğru açılır. Bir seçeneğe basınca DM duyurusu ekranı o ürünün taslağıyla açılır. Bu menü bütün ürünlerde aynıdır.',
      'Sitenin sol menüsünde Turnuvalar "Keşfet" bölümüne, Sıralama "Görev Merkezi" altına taşındı.',
      'Turnuvalar satırında, üyenin henüz katılmadığı, kaydı açık ve kontenjanı dolmamış turnuva sayısı gösterilir. Üye katılınca ya da kayıt kapanınca sayı kendiliğinden düşer. Giriş yapmamış ziyaretçide sayaç çıkmaz.',
    ],
    notes: ['Sayacın görünmesi için panelde ayrı bir ayar yok; kaydı açık turnuva varsa kendiliğinden çıkar.'],
    where: { label: 'Market', href: '/panel?b=market' },
  },
  {
    id: 'toplu-mail-turnuva-sablonlari-2026-12-08',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Bildirimler',
    title: 'Toplu mail: üç yeni turnuva şablonu',
    summary: 'Toplu mailin hazır şablonlarına "Turnuva: kayıtlar kapanıyor", "Turnuva: başladı" ve "Turnuva: sonuçlar" eklendi.',
    body: [
      'Bildirimler → Toplu mail → "Şablon" listesinde üç yeni hazır şablon var: kayıtların kapanacağını hatırlatan son çağrı, turnuvanın başladığını bildiren mail ve şampiyonu duyuran sonuç maili.',
      'Şablonlardaki köşeli parantezli yerler (turnuva adı, kapanış saati, kalan kontenjan gibi) göndermeden önce elle doldurulur.',
      '"Turnuva: sonuçlar" şablonu seçiliyken "Turnuvadan doldur" listesinden bitmiş bir turnuva seçilirse mail kendiliğinden dolar: şampiyon, ödül alan ilk 8 sıra ve KC tutarları (turnuvanın ödeme kaydından), sponsor ödüllü turnuvada ödül notu. Turnuva bitmemişse ya da şampiyonu ve ödül kaydı yoksa uyarı çıkar, mail değişmez.',
      '"Turnuva: başladı" şablonu seçiliyken "Turnuvadan doldur" listesinden devam eden bir turnuva seçilirse mail kendiliğinden dolar: oyun, turnuva türü, oyuncu sayısı, masaya giriş süresi (puan ligi hariç), bitiş saati (girildiyse) ve turnuvanın kendi sayfasına giden "Turnuvaya git" butonu. Turnuva henüz başlamadıysa ya da bittiyse uyarı çıkar, mail değişmez.',
      'Diğer şablonlarda "Turnuvadan doldur" eskisi gibi "Turnuva duyurusu" (kayıtlar açıldı) mailini yazar.',
      'Başlamış ve bitmiş turnuva maillerini sadece o turnuvanın katılımcılarına göndermek için "Kime" listesinden turnuvayı seç.',
    ],
    steps: [
      'Bildirimler → Toplu mail sekmesini aç.',
      '"Şablon" listesinden yeni turnuva şablonlarından birini seç.',
      'Konu ve içerikteki köşeli parantezli yerleri doldur, önizlemeye bak.',
      '"Önce kendine dene" ile kendine deneme maili at, sonra "Kime"yi seçip gönder.',
    ],
  },
  {
    id: 'toplu-mail-2026-12-08',
    date: '2026-12-08',
    kind: 'yeni',
    area: 'Bildirimler',
    title: 'Toplu mail: onaylı üyelere turnuva, kampanya ve sponsor maili',
    summary: 'Mailini onaylamış bütün üyelere ya da bir turnuvanın katılımcılarına panelden toplu mail gönderilir; hemen ya da zamanlı.',
    facts: [
      { label: 'Kimlere gider', value: 'Mailini onaylamış ve listeden çıkmamış üyeler (Bildirimler → Toplu mail → "Kime")' },
      { label: 'Günlük gönderim sınırı', value: 'Varsayılan 2.000, en fazla 50.000 (Bildirimler → Toplu mail → "Günlük gönderim sınırı")' },
      { label: 'Aynı anda bekleyen gönderim', value: 'En fazla 10 (kodda sabit)' },
      { label: 'En ileri zamanlama', value: '60 gün (kodda sabit)' },
      { label: 'Kayıtlı şablon', value: 'En fazla 50 (kodda sabit)' },
      { label: 'Konu / içerik', value: 'Konu en fazla 200 karakter, HTML en fazla 200.000 karakter (kodda sabit)' },
    ],
    body: [
      'Bildirimler bölümünde yeni "Toplu mail" sekmesi var. Hazır şablonlar: Turnuva duyurusu, Kampanya duyurusu, Yeni sponsor, Genel duyuru. Kendi şablonunu adıyla kaydedip sonra açabilirsin.',
      '"Turnuvadan doldur" listesinden bir turnuva seçince turnuvanın adı, oyunu, başlangıç saati, ödülü, katılım ücreti ve kontenjanı maile yazılır; buton turnuvanın kendi sayfasına gider.',
      'Her mailin altında "listeden çık" bağlantısı vardır (yazmazsan kendiliğinden eklenir). Listeden çıkan üyeye toplu mail gitmez; şifre ve hesap onay mailleri yine gider.',
      'Gönderim arka planda sürer. Günlük sınır dolunca kalanlar ertesi gün kendiliğinden devam eder. Gönderimler listesinde kaç kişiye gittiği ve hata sayısı görünür; "Durdur" ile kalanlar iptal edilir.',
    ],
    steps: [
      'Bildirimler → Toplu mail sekmesini aç.',
      'Şablon seç ya da "Turnuvadan doldur"dan turnuva seç; konu ve içerikteki köşeli parantezli yerleri doldur.',
      'Sağdaki önizlemeye bak, "Önce kendine dene" kutusuna kendi mailini yazıp deneme maili gönder.',
      '"Kime" alanından kitleyi seç, hemen göndermek için zamanı boş bırak, sonra "Şimdi gönder" ya da "Zamanla".',
    ],
    notes: [
      'Gönderilen mail geri alınamaz; önce mutlaka deneme maili gönder.',
      'Günlük sınırı mail sağlayıcısının günlük kotasından yüksek yazma, yoksa mailler hata verir.',
    ],
    where: { label: 'Bildirimler → Toplu mail', href: '/panel?b=push&s=mail' },
  },
  {
    id: 'premium-emoji-tum-botlar-2026-12-08',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Telegram → Post Merkezi → Emoji → Premium paket ekle',
    title: 'Premium emoji paketleri bütün botlarda ortak',
    summary: 'Paket eklerken bot seçme kutusu kaldırıldı. Eklenen her paket, daha önce eklenenler dahil, bütün botlarda kullanılır. Her bota ayrı ekleme yapılmaz.',
    facts: [
      { label: 'Paket sayısı', value: 'Sınır yok' },
      { label: 'Paketi okuyan bot', value: 'Bağlı botlar sırayla denenir, okuyabilen ilk bot kullanılır (kodda sabit, panelden seçilmez)' },
      { label: 'Eski paketler', value: 'Ek işlem gerekmez; zaten bütün botlarda kullanılabilir' },
    ],
    body: [
      'Telegram → Post Merkezi → Emoji → "Premium paket ekle": sadece paket linkini yapıştır ve "Paketi ekle"ye bas.',
      'Bir botu kaldırsan da onun okuduğu paketlerin emoji resimleri diğer botlarla yeniden alınır.',
      'Hâlâ "En fazla 20 paket" uyarısı görürsen panel sekmesi yayından önce açılmıştır: sayfayı yenile (Ctrl+F5).',
    ],
  },
  {
    id: 'kampanya-sponsor-secici-2026-12-08',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Site → Kampanyalar → Sponsor site bonusları',
    title: 'Sponsor süzgeci logolu seçiciye dönüştü',
    summary: 'Bonus listesinin üstündeki yan yana sponsor logoları kaldırıldı. Yerine tek bir "Sponsor" düğmesi geldi; basınca bütün sponsorlar büyük logolu bir ızgarada açılır. Sponsor sayısı artsa da şerit bozulmaz.',
    facts: [
      { label: 'Arama kutusu', value: '7 ve daha fazla sponsor olduğunda çıkar (kodda sabit)' },
      { label: 'Izgara', value: 'Telefonda 2, masaüstünde 3 sütun (kodda sabit); sponsor sayısında sınır yok' },
      { label: 'Sponsor sırası', value: 'İçerik → Kampanyalar ve bonuslar listesindeki sıradan gelir (ilk bonusu üstte olan sponsor önce)' },
    ],
    body: [
      'Sitede: Kampanyalar → Sponsor site bonusları. "Sponsor" düğmesi seçili sponsorun logosunu ve bonus sayısını gösterir; hiçbiri seçili değilken ilk 4 sponsorun logosu ve toplam site/bonus sayısı görünür.',
      'Düğmeye basınca masaüstünde altında açılır kutu, telefonda alttan açılan pencere çıkar. Her karoda büyük logo, sponsor adı ve bonus sayısı vardır. "Tüm sponsorlar" karosu süzgeci kaldırır. Esc tuşu, dışarı basmak ya da çarpı pencereyi kapatır.',
      'Panelde yapılacak bir ayar yok: logolar Sponsorlar listesindeki sponsor logosundan okunur.',
    ],
  },
  {
    id: 'premium-emoji-sinirsiz-2026-12-08',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Telegram → Oto Cevap → Sponsor cevap butonları · Telegram → Postlar → Emoji paneli',
    title: 'Sponsor butonlarında sınır kalktı, emoji paneli Telegram düzeninde',
    summary: 'Sponsor cevap butonlarındaki 20 sınırı kaldırıldı. Post yazarken açılan emoji paneli Telegram’daki gibi düzenlendi: sabit boyda tek kayan liste, her paketin yapışkan başlığı, altta paket simgeleri şeridi.',
    facts: [
      { label: 'Sponsor cevap butonu sayısı', value: 'Sınır yok (eskiden 20); Telegram → Oto Cevap → sponsor cevap butonları' },
      { label: 'Premium emoji paketi sayısı', value: 'Sınır yok; emoji panelinde alttaki şeritte "+" düğmesi' },
      { label: 'Emoji panelinin yüksekliği', value: 'Sabit (kodda); paket sayısı arttıkça panel uzamaz, liste kendi içinde kayar' },
    ],
    body: [
      'Sponsor cevap butonları: Sponsorlar listesindeki her aktif sponsor için buton eklenebilir, 20 sonrası artık kaydedilirken atılmıyor.',
      'Emoji paneli: üstte arama, ortada normal emojiler ve eklenen bütün premium paketler alt alta, her paketin adı ve emoji sayısı yapışkan başlıkta. Alttaki şeritte her paketin simgesi var; basınca o pakete kayar. Paket kaldırmak için başlıktaki çöp kutusu simgesine bas, sonra "Kaldır".',
      'Yeni paket: alttaki şeritte "+" düğmesine bas, t.me/addemoji/… linkini yapıştır, "Paketi ekle".',
    ],
  },
  {
    id: 'kampanya-ve-bot-komutlari-2026-12-08',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Site → Kampanyalar · İçerik → Kampanyalar ve bonuslar · Telegram → Telegram Merkezi → Grup ayarları → Bot komutları · Oto Cevap · Post Paylaşım',
    title: 'Yeni sponsor bonus kartları, bonus açıklaması, bot komutları ekranı, sponsor botu postlarını paylaşma',
    summary: 'Kampanyalar sayfasındaki sponsor bonus kartları ve süzgeç menüsü yenilendi. Bonuslara paragraf açıklama yazılabiliyor. Grupta botun dinlediği bütün komutlar tek ekranda açılıp kapanıyor ve ek ad alıyor. Sponsorun kendi botunun attığı post /paylas ile paylaşılıyor.',
    facts: [
      { label: 'Bonus açıklaması', value: 'En fazla 1500 karakter (kodda sabit); İçerik → Kampanyalar ve bonuslar → bonus satırı → "Açıklama"' },
      { label: 'Komut başına ek ad', value: 'En fazla 5, ad başına en fazla 24 karakter (kodda sabit); Telegram Merkezi → Grup ayarları → Bot komutları' },
      { label: 'Kartta sponsor kategorisi', value: 'Sponsorlar listesindeki sponsorun kategorisinden okunur (Ana Sponsor, Elit Sponsor, VIP); sponsor formundan değiştirilir' },
    ],
    body: [
      'Kampanyalar: her sponsor bonus kartında büyük sponsor logosu, sponsor adı ve kategorisi (Ana Sponsor, Elit Sponsor gibi) görünür. "Siteye git" ince altın kenarlı koyu düğme, "Kurallar" sade düğme oldu. Üstteki sekme ve süzgeç çipleri sade bir menüye toplandı.',
      'Bonus açıklaması: İçerik → Kampanyalar ve bonuslar → bonus satırını aç → "Açıklama" kutusuna paragraf yaz (satır atlamaları korunur). Sitede kartta ilk 3 satırı görünür, tamamı kartın "Detay" düğmesiyle açılan pencerededir.',
      'Bot komutları: Telegram Merkezi → Grup ayarları → "Bot komutları" sekmesi. Ban (/ban), ban kaldırma (/banac), atma (/at), genel yasak (/gban), susturma (/sustur 120), susturma açma (/ac), uyarı (/uyar), uyarı sıfırlama (/affet), güvenilir (/guvenilir), mesaj silme (/sil), toplu silme (/temizle), silinmiş hesapları çıkarma (/hayalet), grup kilidi (/kilit, /kilitac) ve üye komutları (/kurallar, /liste, /ben) listelenir. Her komutu aç/kapat; "Ad ekle" ile kendi adını ver (ör. /yasakla). "Komutları kaydet" deyince bot en geç 1 dakikada yeni ayarla çalışır.',
      'Sponsor botu postları (ör. ALKANKA-CASİBOW): Telegram gruplarda başka botun mesajını ve düz yazıyı bota iletmez, bu yüzden #paylaş yazısı görülmüyordu. Artık postu yanıtlayıp /paylas yazmak yeterli: komut Telegram tarafından bota iletilir ve yanıtlanan post paylaşılır. Bot o grupta yönetici olmalı.',
      'Sponsor butonları: Oto Cevap → sponsor cevap butonlarında "Buton emojisi" alanının yanına aramalı emoji seçici eklendi. Normal emoji buton yazısının başına eklenir, premium emoji kimliğiyle kaydedilir.',
    ],
  },
  {
    id: 'dort-istek-2026-12-08',
    date: '2026-12-08',
    kind: 'gelistirme',
    area: 'Telegram → Postlar → Zamanlı postlar · Görevler · Site hesap menüsü · Site sohbeti',
    title: 'Zamanlı postu düzenleme, "Affiliate bağlantını Alkanka\'ya taşı" görevi, hesap menüsünde taşıma düğmesi, sohbette KATIL butonu',
    summary: 'Zamanlı postlar sonradan düzenlenebiliyor. Görevlere sponsor seçilerek affiliate taşıma görevi eklenebiliyor. "İlk yardım" düğmesi "Affiliate\'ini taşı" adıyla hesap menüsüne taşındı. Sohbetteki masa davetlerinde uzun link yerine KATIL butonu çıkıyor.',
    facts: [
      { label: 'Taşıma görevinin sayılması', value: 'Seçilen sponsorda taşıma talebi panelde "Taşındı" olarak işaretlenince (Telegram → Destek → Affiliate taşıma)' },
      { label: 'Görevin sponsoru', value: 'Görev formundaki "Sponsor" alanından seçilir; sponsor seçilmezse herhangi bir sponsorda tamamlanan taşıma sayılır' },
    ],
    body: [
      'Zamanlı postlar: her kartta "Düzenle" düğmesi var. Post, Yeni post ekranında açılır. Yazıyı, medyayı, butonları, hedefleri ve zamanı değiştirip "3. Gönder" adımında yeniden zamanla. Aynı kayıt güncellenir, ikinci bir post açılmaz. "Şimdi gönder" dersen zamanlı kayıt listeden kalkar.',
      'Görevler: görev türlerine "Affiliate bağlantını Alkanka\'ya taşı" eklendi. Görev eklerken "Sponsor" alanında sponsor adları listelenir.',
      'Sitede sol alttaki "İlk yardım" düğmesi kaldırıldı. Aynı işlem artık kullanıcı adına basınca açılan menüde, "Mesajlarım" satırının hemen üstünde, el sıkışma simgesiyle "Affiliate\'ini taşı" adıyla duruyor.',
      'Site sohbetinde "Oyuncu aranıyor" mesajında masa linki yazı olarak değil, kalın ve altı çizili "KATIL" butonu olarak gösterilir. Telegram\'a giden mesaj değişmedi.',
    ],
  },
  {
    id: 'oto-cevap-kural-duzeni-2026-12-07',
    date: '2026-12-07',
    kind: 'gelistirme',
    area: 'Telegram → Telegram Merkezi → Grup ayarları → Oto Cevap → Kendi kuralların',
    title: 'Oto cevap kurallarında ekleme, silme, sıralama ve kopyalama',
    summary: 'Kural listesinin üstüne "Yeni kural" ve "Silinen hazır kuralları geri getir" düğmeleri eklendi. Her kuralda yukarı/aşağı taşıma, kopyalama ve onaylı silme var.',
    facts: [
      { label: 'En fazla kural', value: '30 (kodda sabit)' },
      { label: 'Kural başına tetikleyici kelime', value: 'En fazla 10 (kodda sabit)' },
      { label: 'Sıra', value: 'Listede üstteki kural önce eşleşir; kuralın sağındaki yukarı/aşağı oklarıyla değiştirilir' },
    ],
    body: [
      '"Yeni kural (en üste)" düğmesi boş bir kuralı listenin başına ekler. Listenin altındaki "Kural ekle (en alta)" düğmesi de duruyor.',
      'Her kuralın başlığında kuralın ilk kelimeleri yazar. Sağdaki düğmeler: yukarı taşı, aşağı taşı, kopyala, sil. Silmeden önce onay sorulur. Kopya kapalı gelir, düzenleyip açarsın.',
      'Turnuvalar, market ya da görevler hazır kuralını sildiysen "Silinen hazır kuralları geri getir" düğmesi çıkar ve onları listenin sonuna geri ekler.',
      'Daha önce boş bırakılan yeni bir kural bütün kaydı "en az bir tetikleyici kelime yaz" hatasıyla engelliyordu. Artık kelimesi, cevabı, görseli ve butonu tamamen boş kalan kural kaydedilmez, diğerleri kaydedilir. Yarım doldurulmuş kural (örneğin kelimesi var, cevabı yok) hâlâ uyarı verir.',
      'Ekleme, silme ve sıra değişikliği "Kaydet"e basınca geçerli olur.',
    ],
  },
  {
    id: '2026-12-07-oto-cevap-sayfalar-sponsor-adi',
    date: '2026-12-07',
    kind: 'yeni',
    area: 'Telegram → Telegram Merkezi → Grup ayarları → Oto Cevap',
    title: 'Sohbette "turnuvalar", "market", "görevler" ve sponsor adı yazılınca bot butonlu cevap veriyor',
    summary:
      'Oto cevaba üç hazır kural eklendi: turnuva / turnuvalar, market, görev / görevler yazılınca ilgili sayfaya giden butonlu mesaj gider. Bir sponsorun adı (örneğin Makrobet) yazılınca o sponsorun görseli ve giriş butonu gider. Her kurala görsel, emoji, renkli ve premium emojili buton eklenebilir; kendi kurallarını da aynı şekilde ekleyebilirsin.',
    facts: [
      { label: 'Hazır kurallar', value: 'Oto Cevap → Kendi kuralların listesinde; yazısı, kelimeleri, görseli ve butonları değiştirilir ya da silinir. İlk kayıttan sonra silinen hazır kural geri gelmez' },
      { label: 'Sponsor adı cevabı', value: 'Oto Cevap → "Sponsor adı yazılınca o sponsorun butonu gitsin" (varsayılan açık); görsel, buton yazısı, renk ve link sponsor listesindeki satırından' },
      { label: 'Görselli cevapta yazı', value: 'En fazla 1024 karakter (Telegram sınırı); görsel açılamazsa cevap yazı olarak gider' },
      { label: 'Tekrar süresi', value: 'Aynı kural aynı grupta, Oto Cevap ayarındaki bekleme süresi dolmadan tekrar cevap vermez' },
    ],
    body: [
      'Kurmak için: Telegram → Telegram Merkezi → Grup ayarları → Oto Cevap sekmesini aç.',
      'Hazır kurallar listede görünür. Yazıyı, kelimeleri, görseli ve butonları istediğin gibi değiştir, sonra Kaydet.',
      'Yeni kural için "Kural ekle"ye bas, tetikleyici kelimeleri, mesajı, isteğe bağlı görseli ve butonları gir.',
    ],
  },
  {
    id: '2026-12-07-okey-bot-savunma',
    date: '2026-12-07',
    kind: 'gelistirme',
    area: 'Oyunlar → Okey (bota karşı masa)',
    title: 'Okey botları zorlaştı: oyuncudan önceki bot artık oyuncuya işine yarayacak taşı vermiyor',
    summary:
      'Oyuncu sadece kendisinden önceki botun attığı taşı yerden alabilir. Bu bot artık oyuncunun yerden topladığı taşları takip eder; o taşlara uyan (aynı renkte yakın sayı ya da aynı sayı) taşı atmaktan kaçınır, oyuncunun kendi attığı taşlara benzeyen güvenli taşları tercih eder. Bot oyuncunun eline bakmaz, sadece masada herkesin gördüğü taşları kullanır. Deste, dağıtım ve ödeme değişmedi.',
    facts: [
      { label: 'Ölçüm', value: 'Aynı 80 elde aynı oyuncu modeli: eski botlara karşı %28,7, savunmalı botlara karşı %25,0, savunma + bitiş takibi yapan botlara karşı %21,2 kazandı' },
      { label: 'Ayar', value: 'Kodda sabit; panelde bot gücü ayarı yok' },
      { label: 'Kazanç çarpanı ve ödeme', value: 'Değişmedi' },
    ],
    body: [
      'Savunma: oyuncudan önceki bot, oyuncunun yerden topladığı taşlara uyan taşı atmaktan kaçınır ve oyuncunun kendi attığı taşlara benzeyen taşları tercih eder.',
      'Kendi eli: bitmeye yakın elde her bot, hangi taşı atarsa eli bitirecek taşlardan masada en çok kalanı bekleyeceğini hesaplar ve o atışı seçer. Yerden taş alırken de aynı hesabı yapar.',
      'Botlar oyuncunun eline ya da desteye bakmaz; sadece masada herkesin gördüğü taşları kullanır. Deste ve dağıtım adil kalır.',
    ],
  },
  {
    id: '2026-12-07-bes-gelistirme',
    date: '2026-12-07',
    kind: 'yeni',
    area: 'Market, Üyeler, Turnuvalar, Telegram, bütün panel menüsü',
    title: 'Üyelere market DM bildirimi, üye kartında doğum günü, turnuva duyurusuna medya, sınırsız emoji paketi, menüde yeni sekmede açma',
    summary:
      'Market ürünlerinden üyelere "Yeni ürün", "Yeni stok geldi" ya da "Az kaldı, kaçırma" DM taslağı hazırlanır. Üye kartında doğum günü görünür. Yeni turnuva kaydedilirken duyuruya görsel/video eklenebilir. Premium emoji paketi sınırı kalktı. Panel menüsü ve sekmeleri sağ tıkla yeni sekmede açılır.',
    facts: [
      { label: 'Market DM', value: 'Market → ürün satırındaki gönder (uçak) simgesi → üç seçenek; DM duyuru ekranı taslakla açılır, kendiliğinden gitmez' },
      { label: 'Doğum günü', value: 'Üyeler → üye kartı → "Doğum günü"; üye sitede girmediyse "Girilmemiş" yazar' },
      { label: 'Turnuva medyası', value: 'Turnuva formu son adım → "Duyuruya görsel, video ya da GIF ekleyeceğim"; işaretliyse yazılı otomatik duyuru gitmez, Post Merkezi taslakla açılır' },
      { label: 'Emoji paketi', value: 'Telegram → Premium emoji: paket sayısı sınırı yok (eskiden 20, kodda kaldırıldı)' },
      { label: 'Yeni sekme', value: 'Sol menü satırları ve bölüm sekmeleri bağlantıdır: sağ tık → Yeni sekmede aç, ya da Ctrl/orta tık' },
    ],
    body: [
      'Market DM taslağı kendiliğinden gönderilmez; DM duyuru ekranında kontrol edip "Gönder"e basmak gerekir.',
      'Turnuva duyurusuna medya eklemek için formun son adımındaki kutuyu işaretle; kayıttan sonra Post Merkezi taslak olarak açılır, görseli orada ekleyip gönderirsin.',
    ],
  },
  {
    id: '2026-12-07-sponsor-hesap-ve-aff-zorunlu',
    date: '2026-12-07',
    kind: 'yeni',
    area: 'Market, Turnuvalar, Büyüme → Linkler ve Sponsor hesap onayı',
    title: 'Sponsor ödülü ve sponsor turnuvası için hesap bağlama + affiliate taşıma zorunlu; tıklayan üyeler ve hesap listesi Excel’e alınabiliyor',
    summary:
      'Sponsor ürünü almak ya da sponsora açılmış turnuvaya katılmak için üyenin o sponsordaki hesabı onaylı ve affiliate’i taşınmış olmalı. Eksik adım varsa üyeye sırayla yaptırılır; ikisi tamamsa tekrar sorulmaz.',
    facts: [
      { label: 'Hesap şartı', value: 'Büyüme → Sponsor hesap onayı listesinde o sponsorda "Onaylı" hesap; bekleyen ya da reddedilen hesap yetmez' },
      { label: 'Affiliate şartı', value: 'Telegram → Destek → Affiliate taşıma kartında talep "Taşındı" yapılmış olmalı; özellik kapalıysa bu şart aranmaz' },
      { label: 'Sıra', value: 'Önce hesap bağlama, sonra affiliate taşıma; yapılmış adım tekrar istenmez (kodda sabit)' },
      { label: 'Geçerli yerler', value: 'Sponsor ürünü market talebi ve sponsora açılmış turnuva kaydı; Alkanka ürünü ve sponsorsuz turnuva etkilenmez' },
      { label: 'Market bildirimi', value: 'Telegram → Botlar → Onay bildirim botu: sponsor ürününde ürün satırının altına sponsor adı ve site kullanıcı adı yazılır; şablonda {sponsor} ve {kullanici} alanları da kullanılabilir' },
      { label: 'Tıklayan üyeler', value: 'Büyüme → Linkler: sponsor linki, dış link ve Git düğmesi satırında "Tekil" sayısına basın; seçili tarih aralığındaki üyeler ve tıklama sayıları açılır, Excel düğmesiyle indirilir (en fazla 2.000 üye)' },
      { label: 'Hesap listesi', value: 'Büyüme → Sponsor hesap onayı: sponsor, hesap durumu, affiliate taşındı/taşınmadı ve arama süzgeci; Excel düğmesi süzülen listeyi indirir (en fazla 5.000 kayıt)' },
    ],
    body: [
      'Üye sponsor ürünü için talep açarken ya da sponsora açılmış turnuvaya katılırken sistem önce o sponsordaki hesabına bakar. Hesap bağlı değilse kullanıcı adını bağlaması, bağlı ama onay bekliyorsa onayı beklemesi istenir.',
      'Hesap onaylıysa ama affiliate taşınmamışsa üyeden "İlk yardım → Affiliate taşıma" ile talep açması istenir. Yönetici talebi "Taşındı" yapınca market ve turnuva üyeye açılır.',
      'Giriş yapmamış ziyaretçilerin tıklaması sadece ağ iziyle sayılır; bu kişilerin adı bilinmez, listede sayı olarak görünür.',
    ],
  },
  {
    id: '2026-12-07-gorev-duyuru-tum-botlar',
    date: '2026-12-07',
    kind: 'yeni',
    area: 'Görevler ve Telegram → Postlar → DM duyuru',
    title: 'Görevler Telegram’da duyurulabiliyor; DM duyurusu bütün botların üyelerine gidebiliyor',
    summary:
      'Her görevin satırında iki yeni düğme var: DM bildirimi hazırla ve ana kanalda duyur. DM duyurusunda yeni "Bütün botların üyeleri" kitlesi var: her bot, kendisine /start basmış ya da yazmış kişilere kendi gönderir.',
    facts: [
      { label: 'Görev DM taslağı', value: 'Görevler → görev satırı → kâğıt uçak simgesi; DM duyuru ekranında taslak hazır açılır' },
      { label: 'Görev kanal postu', value: 'Görevler → görev satırı → megafon simgesi; Post Merkezi’nde ana kanal seçili taslak açılır' },
      { label: 'Ana kanal', value: 'Kayıtlı Duyuru kanalı; kayıtlı değilse taslak açılmaz' },
      { label: 'Bütün botların üyeleri', value: 'Bir kişiye en fazla 1 mesaj; birden çok bota yazdıysa ilk yazdığı bot gönderir' },
      { label: 'Gönderim hızı', value: 'Turda en fazla 900 kişi, mesajlar arası 40 ms (kodda sabit, diğer DM duyurularıyla aynı)' },
      { label: 'Bildirimleri kapatan', value: 'Hiçbir bottan duyuru almaz' },
    ],
    body: [
      'Taslaklar kendiliğinden gönderilmez: metni, görseli ve düğmeleri düzenleyip sen gönderirsin. Hazır metinde görevin adı, açıklaması, KP ödülü, kişi sınırı ve son günü yazar; "Görevi yap" düğmesi görevin sayfasına gider.',
      'Bot listesi bugünden itibaren dolar: botlara özel mesajla yazan ya da düğmeye basan herkes kaydedilir. Sohbet botuna Telegram hesabını bağlamış eski üyeler listeye kendiliğinden eklenir. Daha önce başka botlara yazmış ama o günden beri yazmamış kişiler Telegram bunları bota bildirmediği için listede yoktur; tekrar yazınca eklenir.',
      'Botu engelleyen kişi sadece o botun listesinde engelli sayılır; botla yeniden yazışınca açılır.',
    ],
    steps: [
      'Görevler bölümünde duyuracağın görevin satırındaki kâğıt uçak (DM) ya da megafon (ana kanal) simgesine bas.',
      'Açılan taslağı düzenle.',
      'DM için kitleden "Bütün botların üyeleri"ni seç ve gönder; kanal postunu Post Merkezi’nden gönder.',
    ],
  },
  {
    id: '2026-12-07-tasima-dugmeleri',
    date: '2026-12-07',
    kind: 'gelistirme',
    area: 'Telegram → Destek → Affiliate taşıma',
    title: 'Affiliate taşımada botun gösterdiği düğmeler ve mesajlar artık panelden düzenleniyor',
    summary:
      'Üye botta "Affiliate taşıma"ya basınca çıkan sponsor düğmeleri, Vazgeç düğmesi ve botun gönderdiği bütün mesajlar eskiden kodda sabitti. Artık Affiliate taşıma ayar kartındaki "Botta üyenin gördüğü düğmeler ve mesajlar" bölümünden değiştirilir.',
    facts: [
      { label: 'Bir satırdaki sponsor düğmesi', value: '1-8, varsayılan 2; "Bir satırda kaç düğme"' },
      { label: 'Düğme yazısı', value: 'En fazla 40 karakter; her sponsor ve Vazgeç için ayrı kutu' },
      { label: 'Düğme rengi', value: 'Varsayılan / Mavi / Yeşil / Kırmızı; genel renk + sponsor başına ayrı renk' },
      { label: 'Bot mesajları', value: '11 mesaj; her biri 80-600 karakter; boş bırakılan hazır metinle gider' },
      { label: 'Kim değiştirir', value: 'Sadece ana yönetici' },
    ],
    body: [
      'Her sponsor düğmesinin yazısı, rengi ve premium emojisi ayrı ayarlanır; "Göster" kutusu kaldırılan sponsor botta çıkmaz. Vazgeç düğmesi de gizlenebilir.',
      'Mesajlara {sponsor} (seçilen site), {kullanici} (yazılan kullanıcı adı) ve {no} (talep numarası) yazılabilir; bot gönderirken bunları doldurur. Mesaj kutularının yanında aramalı emoji seçici var.',
      '/start menüsündeki "Affiliate taşıma" düğmesinin kendisi önceki gibi Botlar → Destek menüsü bölümünden düzenlenir.',
    ],
    steps: [
      'Telegram → Destek → Affiliate taşıma sekmesini aç.',
      'Ayar kartında "Botta üyenin gördüğü düğmeler ve mesajlar" bölümünde düğmeleri ve mesajları düzenle.',
      'Kartın altındaki "Kaydet"e bas.',
    ],
  },
  {
    id: '2026-12-07-saldiri-sureleri',
    date: '2026-12-07',
    kind: 'gelistirme',
    area: 'Telegram Merkezi → Grup ayarları → Saldırı koruması (ve Bekçi)',
    title: 'Doğrulama süresi ve çıkarma süresi artık panelden ayarlanıyor',
    summary:
      'Yeni gelenin doğrulama için kaç dakikası olduğu ve baskında çıkarılanların kaç dakika gruba giremeyeceği eskiden kodda sabitti (3 ve 10 dakika). Artık iki sayı kutusundan değiştirilir; bütün gruplara aynı süre uygulanır.',
    facts: [
      { label: 'Doğrulama süresi', value: '1-60 dk, varsayılan 3; Saldırı koruması → "Doğrulama süresi"' },
      { label: 'Çıkarma süresi', value: '1-1440 dk, varsayılan 10; Saldırı koruması → "Çıkarma süresi"' },
      { label: 'Geçerli olduğu yer', value: 'Çıkarma süresi baskın koruması, baskın modu, toplu üye ekleme ve "son girenleri çıkar" düğmesinde aynı' },
    ],
    body: [
      'Doğrulama süresi doğrulamanın üç türünde de (tek buton, emoji, özelden) ve gruba üye olmadan yorum yazan hesaba sorulan doğrulamada kullanılır. Bot mesajlarında yazan dakika da bu sayıdır.',
      'Çıkarma kalıcı ban değildir; süre bitince Telegram yasağı kendisi kaldırır ve kişi yeniden katılabilir.',
      'Değişiklik kaydedildikten sonra en geç 15 saniye içinde bota geçer. Önceden başlamış doğrulamalar eski süreyle biter.',
    ],
    steps: [
      'Telegram Merkezi → Grup ayarları → Saldırı koruması sekmesini aç.',
      '"Doğrulama süresi" ve "Çıkarma süresi" kutularına dakikayı yaz.',
      '"Saldırı korumasını kaydet"e bas.',
    ],
    notes: ['Sınır dışındaki bir sayı kaydedilirken en yakın sınıra çekilir.'],
    where: { label: 'Telegram', href: '/panel?b=telegram' },
  },
  {
    id: '2026-12-07-start-menu-saldiri-emoji',
    date: '2026-12-07',
    kind: 'gelistirme',
    area: 'Telegram → Botlar → Destek menüsü, Telegram Merkezi → Grup ayarları → Saldırı koruması',
    title: '/start menüsü tamamen düzenlenebilir, saldırı koruması tek düğmeyle açılıp kapanır, her yazıda aramalı emoji',
    summary:
      'Destek botunun /start menüsündeki her düğmenin yazısı, rengi, emojisi, sırası ve satırdaki sayısı panelden değişir; kendi link düğmelerin eklenir. Saldırı botlarına karşı korumalar ayrı bir sekmede toplandı. Emoji seçicide arama var: "çiçek" yazınca normal ve premium bütün çiçekler çıkar.',
    facts: [
      { label: 'Satırdaki düğme sayısı', value: '1-8 (Telegram sınırı); Destek menüsü → "Bir satırda kaç ... düğmesi"' },
      { label: 'Link düğmesi', value: 'En fazla 20; Destek menüsü → 1. adım → "Link düğmeleri"' },
      { label: 'Konu düğmesi', value: 'Destek menüsü → 2. adım → "Konu düğmeleri" (sınır kodda sabit)' },
      { label: 'Baskın koruması', value: '1 dakikadaki giriş sayısı, 0 = kapalı; Saldırı koruması → "Baskın koruması"; "Hepsini aç" boşsa 10 yazar' },
    ],
    body: [
      'Destek menüsünde sponsor düğmeleri sıralanır, yazısı ve rengi değişir, gizlenir. "Genel" ve "Affiliate taşıma" düğmelerinin yazısı, rengi ve emojisi de değişir; Genel düğmesi gizlenebilir.',
      'Menünün altına istediğin kadar link düğmesi ekleyebilirsin (site, kanal, kampanya sayfası). Yazısı ya da geçerli adresi olmayan link kaydedilmez.',
      'Saldırı koruması sekmesinde doğrulama (captcha), bilinen spam hesap kontrolü, sahte yönetici koruması ve baskın koruması bir arada. "Hepsini aç / Hepsini kapat" düğmesi var; "Hepsini kapat" küfür/link süzgeçlerini kapatmaz.',
      'Emoji seçici artık arama kutulu ve post düğmelerinde, destek menüsünde ve Post Merkezi\'nde var. Premium emoji seçilince düğmenin premium simgesi olur, kimliği elle yazmak gerekmez.',
    ],
    steps: [
      'Telegram → Botlar → Destek menüsü: düğmeleri düzenle, "Menüyü kaydet"e bas.',
      'Telegram Merkezi → Grup ayarları → Saldırı koruması: "Hepsini aç" ya da tek tek seç, "Saldırı korumasını kaydet"e bas.',
      'Bekçi botu ve grup seçilmemişse korumalar çalışmaz: Grup ayarları → Kurulum.',
    ],
    notes: ['Premium emoji aramada çıkması için önce Post Merkezi → Emoji → "Premium paket ekle" ile paket eklenmeli.'],
    where: { label: 'Telegram', href: '/panel?b=telegram' },
  },
  {
    id: '2026-12-07-aff-tasima-onarim',
    date: '2026-12-07',
    kind: 'duzeltme',
    area: 'Telegram → Destek → Affiliate taşıma',
    title: 'Affiliate taşıma düzeltildi: bot butonları çalışıyor, girişsiz talep, açma ayarı en üstte',
    summary:
      'Destek botundaki taşıma butonları basınca hiçbir şey yapmıyordu, sitedeki "İlk yardım" düğmesi sürekli giriş istiyordu ve aç/kapa ayarı listenin altında kalıyordu. Üçü de düzeltildi.',
    facts: [
      { label: 'Açma / kapama', value: 'Telegram → Destek → Affiliate taşıma → en üstteki "Affiliate taşımayı aç / kapat" kartı (sadece ana yönetici)' },
      { label: 'Taşıma hediyesi', value: `Sponsor başına 0-${MAX_TRANSFER_GIFT_TEXT} KC, isteğe bağlı; aynı kartta "Taşıma hediyesi"` },
      { label: 'Üye başına açık talep', value: '3 (kodda sabit)' },
      { label: 'Siteden açılan talep bağlantısı', value: '2 saat geçerli (kodda sabit)' },
    ],
    body: [
      'Destek botunda "Affiliate taşıma", sponsor seçimi ve "Vazgeç" butonları artık çalışıyor. Önceden bot bu butonlara gelen basışları destek bölümüne iletmiyordu.',
      'Destek botu sohbet botuyla aynıysa, siteden gelen taşıma bağlantısı yanlışlıkla hesap bağlama sanılıp yok sayılıyordu. Bu da düzeltildi.',
      'Sitedeki "İlk yardım" düğmesi giriş yapmamış ziyaretçiyi artık doğrudan destek botuna götürüyor. Giriş zorunlu değil; KC hediyesi sadece Alkanka üyeliğiyle açılan talepte verilir.',
      'Panel ekranının en üstünde aç/kapa kartı ve "Nasıl işler, kim onaylar?" adımları var.',
    ],
    steps: [
      'Telegram → Destek → Affiliate taşıma ekranını aç.',
      'En üstteki kartta "Affiliate taşıma açık" kutusunu işaretle, istersen sponsor başına hediye gir, Kaydet\'e bas.',
      'Gelen talepte "Kopyala" ile satırı sponsora gönder, "Sponsora ilettim"e bas.',
      'Sponsor taşıdığını söyleyince "Taşındı" de (Telegram\'daki bilette "Çözüldü" de aynı işi yapar). Taşınmadıysa "Reddet" ile neden yaz.',
    ],
    notes: [
      'Onaylayanlar: o sponsorun destek grubundaki yetkililer ya da panelde Telegram moderasyon yetkisi olan personel.',
      'Kapalıyken sitede "İlk yardım" düğmesi ve botta "Affiliate taşıma" butonu görünmez.',
    ],
    where: { label: 'Affiliate taşıma', href: '/panel?b=telegram' },
  },
  {
    id: '2026-12-07-bot-gucu-ayari',
    date: '2026-12-07',
    kind: 'gelistirme',
    area: 'Oyunlar → Tavla, Bilardo, Kafa Topu (bota karşı)',
    title: 'Bot gücü yeniden ayarlandı (hedef: bot %65 kazansın)',
    summary:
      'Tavla ve Bilardo botları güçlendi, Kafa Topu botu bir tık yumuşadı. Sonuç gizlice değiştirilmez: zar, deste ve vuruşlar adil kalır, sadece botun oyun gücü değişti.',
    body: [
      'Ayardan önceki canlı oranlar (bota karşı, beraberlik hariç): Okey bot %66, Tavla %37, Bilardo %43, Kafa Topu %91, Kafa Basketbolu (hile sonrası) yetersiz veri.',
      'Tavla: bot rakip taşını vurmaya ve açık taş bırakmamaya daha çok önem verir. Yeni bot eski botu 800 deneme maçında %54 yendi. Okey ve Kafa Basketbolu değişmedi.',
      'Bilardo (Zor): daha isabetli nişan, her vuruşta daha çok deneme. Kafa Topu (Zor): daha geç tepki ve biraz daha sapma. Kafa Basketbolu Zor seviyesi aynı.',
      'Oran oyuncunun becerisine bağlıdır, tam %65 garanti edilemez. Bir hafta sonra oranlara yeniden bakılacak.',
    ],
    facts: [
      { label: 'Bilardo Zor nişan sapması', value: '0,0008 → 0,0003. Kodda sabit (lib/games/bilardo.ts), panelden değişmez.' },
      { label: 'Bilardo Zor deneme sayısı', value: '200 → 300 vuruş. Kodda sabit, panelden değişmez.' },
      { label: 'Kafa Topu Zor', value: 'Tepki 2 → 3 adım, sapma 3 → 12 px, boş durma %18 → %24. Kodda sabit, panelden değişmez.' },
      { label: 'Günlük bot kârı sınırı', value: 'Değişmedi; Oyunlar → oyun kartı → günlük bot kârı (varsayılan 3.000 KC).' },
    ],
  },
  {
    id: '2026-12-07-okey-bot-sunucu-dogrulama',
    date: '2026-12-07',
    kind: 'duzeltme',
    area: 'Oyunlar → Okey (bota karşı)',
    title: 'Okey bot masasında galibiyet artık sunucuda doğrulanıyor',
    summary:
      'Coinli Okey bot elinde taşlar sunucunun verdiği tohumdan dağıtılır. Üye kazandığında el kaydı sunucuya gider, sunucu eli baştan oynatır; tutmazsa galibiyet ödenmez, bahis iade edilir.',
    body: [
      'Önceden galibiyeti ve çarpanı tarayıcı bildiriyordu. Artık sunucu aynı taşları dağıtıp üyenin her çekiş ve atışını, botların her hamlesini yeniden oynar; galibiyet ve çarpan (normal / okey / çift) sunucunun bulduğu sonuçtur.',
      'Oyunun kuralları, masa görünümü ve bot zorluğu değişmedi. Sayfa yenilenince el kaldığı yerden devam eder. Deneme eli (coinsiz) eskisi gibi çalışır.',
      'Tutmayan galibiyet sunucu kaydına "[okey-replay] galibiyet doğrulanamadı" satırıyla düşer. Ekibin yapması gereken bir şey yok.',
    ],
    facts: [
      { label: 'Doğrulama süresi', value: 'Galibiyet başına yaklaşık 1-2 saniye' },
      { label: 'El kaydında en fazla hamle', value: '120 tur; aşan kayıt geçersiz sayılır. Kodda sabit, panelden değişmez.' },
      { label: 'Tutmayan galibiyet', value: 'Beraberlik, bahis iade. Kodda sabit, panelden değişmez.' },
    ],
  },
  {
    id: '2026-12-07-affiliate-tasima-tekrar',
    date: '2026-12-07',
    kind: 'duzeltme',
    area: 'Telegram → Destek → Affiliate taşıma · Destek botu',
    title: 'Aynı kullanıcı adıyla ikinci taşıma talebinde doğru uyarı',
    summary:
      'Aynı sponsor ve aynı kullanıcı adı için açık bir talep varken yeni talep gelirse üyeye artık "Bu kullanıcı adı için açık bir taşıma talebi zaten var" yazıyor.',
    body: [
      'Önceden ikinci talep veritabanı tarafından doğru şekilde engelleniyordu, ancak üyeye genel bir hata mesajı gidiyordu. Talep iki kez açılmıyordu, coin ya da hediye etkilenmedi.',
      'Artık site formunda ve destek botunda üye açık talebin olduğunu açıkça görüyor. Ekibin yapması gereken bir şey yok.',
    ],
  },
  {
    id: '2026-12-06-affiliate-tasima',
    date: '2026-12-06',
    kind: 'yeni',
    area: 'Telegram → Destek → Affiliate taşıma · Site → İlk yardım · Destek botu',
    title: 'Affiliate taşıma talepleri: site + destek botu + panel',
    summary: 'Üye sponsor siteyi seçip o sitedeki kullanıcı adını yazar, talep "Affiliate taşımak istiyorum" notuyla destek botu üzerinden size gelir. Sponsora iletip "Taşındı" dediğinizde üyeye bottan haber ve ayarlıysa KC hediyesi gider.',
    body: [
      'Sitede sol altta "İlk yardım" düğmesi çıkar (oyun sayfalarında çıkmaz). Üye sponsor siteyi seçer, kullanıcı adını yazar, "Affiliate taşımak istiyorum" der; destek botu açılır, üye Başlat\'a basınca talep gönderilir.',
      'Destek botunun /start menüsünde de "Affiliate taşıma" seçeneği vardır: üye sponsoru seçer ve kullanıcı adını yazar. Talep yetkili grubuna "Affiliate taşımak istiyorum" ibaresiyle düşer.',
      'Panel → Telegram → Destek → "Affiliate taşıma" sekmesinde talepler Bekleyenler / Taşınanlar / Reddedilenler olarak listelenir. Her satırda "Sponsora ilettim", "Taşındı" ve "Reddet" düğmeleri vardır. Reddederken yazdığınız neden üyeye gider.',
      'KC hediyesi sadece Alkanka üyeliği bağlı talepte ve "Taşındı" denince bir kez yüklenir; aynı talep için ikinci kez ödenmez.',
    ],
    facts: [
      { label: 'Taşıma hediyesi', value: 'Panel → Telegram → Destek → Affiliate taşıma → ayarlar → "Taşıma hediyesi (KC)", sponsor başına; 0 = hediye yok' },
      { label: 'Sponsor başına en fazla hediye', value: `${MAX_TRANSFER_GIFT_TEXT} KC — kodda sabit` },
      { label: 'Üye başına aynı anda açık talep', value: '3 — kodda sabit' },
      { label: 'Siteden hazırlanan talebin botta gönderilme süresi', value: '2 saat — kodda sabit' },
      { label: 'Özelliği açma/kapatma ve tanıtım yazısı', value: 'Panel → Telegram → Destek → Affiliate taşıma → ayarlar' },
    ],
    steps: [
      'Panel → Telegram → Destek → Affiliate taşıma sekmesini açın.',
      'Ayarlarda özelliği açın, her sponsor için hediye tutarını girin ve kaydedin.',
      'Gelen talebi sponsora iletin, "Sponsora ilettim" deyin.',
      'Sponsor hesabı taşıyınca "Taşındı" deyin. Olmadıysa nedeniyle "Reddet" deyin.',
    ],
    notes: [
      'Üyeden sadece sponsor sitedeki kullanıcı adı istenir. Şifre ya da e-posta istemeyin.',
      'Gerçek Telegram ve canlı panelde henüz denenmedi.',
    ],
    where: { label: 'Affiliate taşıma', href: '/panel?b=telegram' },
    important: true,
  },
  {
    id: '2026-12-06-onay-maili-teslim',
    date: '2026-12-06',
    kind: 'duzeltme',
    area: 'Üyeler → Mail ayarları · Site → Kayıt ol',
    title: 'Onay ve şifre mailleri: düz yazı sürümü eklendi, önizleme satırı düzeltildi',
    summary: 'Onay maili gönderiliyordu ama 6 Aralık 14:37’de kaydedilen şablondan sonra çoğu üyenin gelen kutusuna düşmedi. Artık her mail HTML ile birlikte düz yazı sürümüyle gider ve şablondaki boş "%PRE%" önizleme satırı mail konusuyla doldurulur.',
    body: [
      'Ölçüm: 5 Aralık’tan 6 Aralık 14:37’ye kadar açılan 58 hesabın 42’si maildeki linke tıklayıp birkaç dakika içinde onaylandı. 14:37’den sonra açılan 16 hesabın sadece 2’si onaylandı. SMTP sunucusu mailleri kabul ediyor (DNS kayıtları SPF, DKIM, DMARC tam). Yani mail gönderiliyor ama çoğu spam klasörüne düşüyor.',
      'Panelden kaydedilen şablonun başında "%PRE%" yazısı duruyordu. Bu yazı gelen kutusunda konu satırının yanında görünüyordu. Artık gönderirken mail konusuyla doldurulur.',
      'Her mailin düz yazı sürümü şablondan kendiliğinden çıkarılır, link de içinde olur. Şablonda ayrıca bir şey yapmanız gerekmez.',
      'Öneri: onaylar yeniden düşmezse Panel → Üyeler → Mail ayarları → "Hesap onay maili" alanlarını boşaltıp kaydedin. Boş alan sitenin hazır şablonunu kullanır.',
      'Onaylamamış üye giriş yapmayı denediğinde onay maili yeniden gider (dakikada en fazla bir kez). Üyeye spam klasörüne bakmasını söyleyin. Panel → Üyeler → üye kartı → "Onaylı hesap yap" ile elle de onaylanabilir.',
    ],
    facts: [
      { label: 'Onay linkinin geçerlilik süresi', value: '60 dakika — kodda sabit' },
      { label: 'Girişte onay mailinin yeniden gönderim aralığı', value: 'Dakikada en fazla 1 — kodda sabit' },
      { label: 'Onay zorunluluğu', value: 'Panel → Üyeler → Mail ayarları → "Mail onayı zorunlu" (açık)' },
      { label: 'Onay zorunluluğunun başladığı tarih', value: '5 Aralık 2026 03:39 (TR) sonrası açılan hesaplar — kodda sabit' },
    ],
  },
  {
    id: '2026-12-06-blackjack-yan-bahis-ve-kapali-katla',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Oyunlar → Oyun ayarları → Blackjack · Site → Oyunlar → Blackjack',
    title: 'Blackjack: yan bahislerin kendi çipleri ve panel ayarı, kapalı katlamada kart kapalı gelir',
    summary: 'Yan bahisler (Çift ve 21+3) artık ana bahisle aynı çipleri kullanmıyor: masada ayrı bir yan bahis çip sırası var ve tutarları panelden ayrı ayarlanır. Tepsinin üstünde Çift, Ana bahis ve 21+3 tutarları ayrı ayrı yazar. Kapalı katlamada kart krupiyenin destesinden kapalı gelir, krupiye açınca yerinde döner.',
    body: [
      'Masada iki çip sırası var: üst sıra ana bahis çipleri (ortadaki yuvarlak), alt sıra yan bahis çipleri (soldaki Çift ve sağdaki 21+3 yuvarlağı). Ana bahis çipi yan bahse, yan bahis çipi ana bahse konmaz.',
      'Yan bahis tutarını ayarlamak için: Panel → Oyunlar → Oyun ayarları → Blackjack kartı → "Yan bahis çipleri: Perfect Pairs ve 21+3" alanına tutarları virgülle yazıp kaydedin (örnek: 10, 25, 50, 100).',
      'En küçük yan bahis çipi yan bahsin alt sınırı, en büyük çip üst sınırıdır. Üye çipleri üst üste koyarak bu aralıktaki her tutarı yatırabilir. Sunucu bu aralığın dışındaki yan bahsi kabul etmez.',
      'Kapalı katlama: kart krupiyenin destesinden uçar ve kapalı (arkası dönük) iner. Krupiye açınca kart olduğu yerde döner. Masada tek oyuncu varken krupiye hemen oynasa da kart önce kapalı görünür, sonra açılır.',
      'Ana bahis çipleri, bahis kuralları ve ödeme oranları değişmedi.',
    ],
    facts: [
      { label: 'Yan bahis çipleri (varsayılan)', value: '10, 25, 50 KC — Panel → Oyunlar → Oyun ayarları → Blackjack → "Yan bahis çipleri" alanından değişir' },
      { label: 'Yan bahis çipi sayısı', value: 'En fazla 8 — aynı alan' },
      { label: 'Yan bahis alt / üst sınırı', value: 'En küçük ve en büyük yan bahis çipi — aynı alan' },
      { label: 'Ana bahis çipleri', value: 'Panel → Oyunlar → Oyun ayarları → Blackjack → bahis tutarları alanı (değişmedi)' },
      { label: 'Kapalı kartın açılmadan önce beklediği süre (tek oyuncu)', value: '0,9 saniye — kodda sabit' },
    ],
  },
  {
    id: '2026-12-06-blackjack-cip-degeri',
    date: '2026-12-06',
    kind: 'duzeltme',
    area: 'Site → Oyunlar → Blackjack',
    title: 'Blackjack: çiplerin ve bahis yuvarlaklarının üstündeki rakamlar görünüyor',
    summary: 'Çip tepsisindeki çiplerin değeri ve bahis yuvarlaklarına (Çift, Ana bahis, 21+3) konan çipin üstündeki toplam tutar görünmüyordu: çipin ortasındaki renkli daire yazının üstüne çiziliyordu. Artık her çipte değeri, her yuvarlakta konan toplam bahis yazar.',
    body: [
      'Çip tepsisi: her çipin ortasında kaç KC olduğu yazar. Üye çipi seçer, sonra yuvarlağa dokunur.',
      'Bahis yuvarlakları: çip konunca yuvarlağın içindeki çipte o yuvarlağa konan toplam tutar yazar (örnek: üç kez 100 KC konursa 300).',
      'Bahis kuralları, çip değerleri ve renkleri değişmedi; sadece yazının görünmesi düzeltildi.',
    ],
    facts: [
      { label: 'Çip değerleri', value: 'Panel → Oyunlar → Oyun ayarları → Blackjack kartındaki bahis tutarları (değişmedi)' },
    ],
  },
  {
    id: '2026-12-06-cember-ust-kisim-sade',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Oyunlar → Jako Çemberi',
    title: 'Jako Çemberi ekranının üst kısmı sadeleşti',
    summary: 'Etkinlik listesinin ve seçili etkinliğin üstündeki uzun açıklamalar tek bir katlanır "Jako Çemberi nasıl çalışır?" kutusuna alındı. Etkinlik sayısı başlığın yanında yazar. Ayarlar ve sekmeler değişmedi.',
    body: [
      'Etkinlikler başlığının yanında kaç etkinlik kurulduğu ve en fazla kaç tane kurulabileceği yazar (örnek: 3/30).',
      'Seçili etkinliğin adı, "Sil" ve "Etkinlik açık" kutusu tek satırda; altında aynı beş sekme durur: Genel, Katılım şartları, Ödüller, Zamanlama, Deneme ve geçmiş.',
      'Nasıl çalıştığını okumak için etkinlik listesinin altındaki "Jako Çemberi nasıl çalışır?" satırına basılır.',
    ],
    facts: [
      { label: 'En fazla etkinlik sayısı', value: '30 (kodda sabit, panelden değişmez; başlığın yanında yazar)' },
    ],
  },
  {
    id: '2026-12-06-blackjack-acil-duzeltme',
    date: '2026-12-06',
    kind: 'duzeltme',
    area: 'Site → Oyunlar → Blackjack',
    title: 'Blackjack: koltuk değiştirme, masa sohbeti, son el kutusu ve kart taşması düzeltildi',
    summary: 'Masada oturan üye bahisler açıkken boş bir koltuğa basarak koltuk değiştirebilir. Masa sohbeti sadece son 30 dakikanın mesajlarını gösterir. "Son el kazananları" kutusu artık açılmamış krupiye elini yazmaz. Uzun ellerde kartlar masadan taşmaz.',
    body: [
      'Koltuk değiştirme: bahis süresi açıkken (el başlamadan) masadaki boş koltuğa basılır, üye bahsiyle birlikte o koltuğa geçer. El oynanırken koltuk değişmez, ekranda bunun sebebi yazar. Masadan kalkmak için "Masadan kalk" düğmesi yerinde duruyor.',
      'Masa sohbeti: Blackjack masaları ve canlı rulet her gün aynı oda adını kullandığı için günler önceki yazışmalar görünüyordu. Artık her masada sadece son 30 dakikanın mesajları gösterilir; eski mesajlar silinmedi, sadece gösterilmiyor.',
      '"Son el kazananları": kimsenin bahis koymadığı turlar da "oynanmış el" sayılıyor ve hiç açılmamış krupiye eli (iki kartın toplamı) yazılıyordu. Artık sadece en az bir oyuncunun bahisle oynadığı el sayılır.',
      'Kartlar: dört ve daha fazla kartlı ellerde kartlar daha sık dizilir; telefonun dikey ve yatay ekranında el masanın içinde kalır. Telefonda kartlar biraz küçüldü ve oyuncunun isim kutusu artık kartların üstünde durur, komşu koltuğun kartları ismi kapatmaz.',
      '"Battı" etiketi: el bitip kartlar atılan kart tepsisine toplanırken etiket masanın ortasında kalıyordu. Artık kartlarla birlikte kalkar.',
    ],
    facts: [
      { label: 'Masa sohbetinde gösterilen süre', value: '30 dakika (kodda sabit, panelden değişmez)' },
      { label: 'Koltuk değiştirme zamanı', value: 'Sadece bahis süresi açıkken (kodda sabit)' },
    ],
  },
  {
    id: '2026-12-06-uye-karti-alt-sekmeler',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → üye kartı (bir kişinin adına basınca açılan pencere)',
    title: 'Üye kartı alt sekmelere ayrıldı',
    summary: 'Üye kartında etiketler ve dört rakam (güven puanı, uyarı, mesaj, ilk görülme) üstte kaldı. Altında üç sekme var: İşlemler, Hesap ve gruplar, Son kayıtlar.',
    body: [
      'Kart açılınca İşlemler sekmesi gelir. Güvenilir yap, 24 saat sustur, susturmayı kaldır ve uyarıları sıfırla "Günlük işlemler" satırında; mesajlarını sil, tüm gruplardan banla ve yasağı kaldır kırmızı çerçeveli "Geri alınması zor işlemler" kutusunda durur.',
      'Hesap ve gruplar: site üyeliği (bağlantıyı kaldırma düğmesiyle), yazdığı gruplar ve gruplara giriş kayıtları. Hiçbir grupta görülmediyse bunu yazar.',
      'Son kayıtlar: bekçinin ve yöneticilerin bu kişi için yaptıkları; sekmenin yanında kayıt sayısı yazar.',
      'Düğmelerin yaptığı iş, onay soruları ve izinler değişmedi. Genel yasağı yine sadece ana yönetici kaldırır.',
    ],
  },
  {
    id: '2026-12-06-dayaniklilik-istatistik-alt-sekmeler',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → Durum → Dayanıklılık / İstatistik',
    title: 'Dayanıklılık ve İstatistik ekranları alt sekmelere ayrıldı',
    summary: 'Dayanıklılık ekranındaki üç kart artık ayrı alt sekmelerde: Kanal adresi, Site köprüsü, Davet linkleri. İstatistik ekranında günlük ve saatlik grafikler ayrı sekmelerde duruyor.',
    body: [
      'Dayanıklılık: açılışta Kanal adresi sekmesi gelir. Kanal adresini değiştirme, köprü sayıları ve davet linki oluşturma/iptal etme işlemleri aynı kaldı, sadece ayrı sekmelere taşındı.',
      'İstatistik: üstteki sohbet seçimi, dönem düğmeleri, Yenile ve toplam sayılar yerinde duruyor. Altında "Gün gün" (grafik + günlük tablo) ve "Saatlere göre" (en yoğun saatler) sekmeleri var.',
      'İstatistiğin altındaki "sayılar nasıl tutuluyor" notları artık katlanır kutuda; açınca okunur. Sayıların hesaplanması değişmedi.',
    ],
  },
  {
    id: '2026-12-06-durum-alt-sekmeler',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → Durum',
    title: 'Durum ekranı üç alt sekmeye ayrıldı',
    summary: 'Durum ekranındaki üç uzun liste artık alt sekmelerde: Bölümler, Botlar, Gruplar ve kanallar. Sorunlu ya da bakılması gereken kayıt sayısı sekmenin yanında yazar.',
    body: [
      'Üstteki özet satırı ("Her şey çalışıyor" / "N yerde sorun var") ile "Yeniden kontrol et" ve "Kontrol et ve onar" düğmeleri yerinde duruyor.',
      'Bölümler sekmesi Telegram ekranındaki her bölümün durumunu gösterir. Botlar sekmesi her botun işini ve bildirimlerin siteye ulaşıp ulaşmadığını, Gruplar ve kanallar sekmesi botun görev yaptığı sohbetleri ve eksik yetkileri gösterir.',
      'Sekme yanındaki sayı "Sorun var" ve "Bakılmalı" durumundaki kayıtları sayar; sorun yoksa sayı görünmez. Kontrollerin kendisi değişmedi.',
    ],
  },
  {
    id: '2026-12-06-elle-atilan-adimlar',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → Postlar → Elle atılan postlar',
    title: 'Elle atılan postlar formu üç adıma ayrıldı',
    summary: 'Kural formu artık numaralı üç bölümden oluşuyor: 1. Kanal, 2. İmza, 3. Butonlar. Uzun açıklama "Nasıl çalışır?" kutusuna alındı, kayıtlı kurallar başlık ve sayaçla listeleniyor.',
    body: [
      '1. Kanal bölümünde kanalı izleyen bot, kanal ve "Kural açık" düğmesi bulunur.',
      '2. İmza bölümünde yazının altına eklenecek imza ve sponsor imzası seçilir. İkisi de boş bırakılabilir.',
      '3. Butonlar bölümünde her postun altına eklenecek butonlar hazırlanır.',
      'Kayıtlı kurallar listesinin üstündeki "Yeni kural" düğmesi formu temizler. Kuralın işleyişi ve ayarları değişmedi.',
    ],
  },
  {
    id: '2026-12-06-dm-duyuru-adimlar',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → Postlar → DM duyuru',
    title: 'DM duyuru formu dört adıma ayrıldı',
    summary: 'DM duyuru formu artık numaralı dört bölümden oluşuyor: 1. Mesajı yaz, 2. Dosya ve butonlar, 3. Kime ve ne zaman, 4. Dene ve gönder. Önizleme sağda sabit duruyor.',
    body: [
      '1. Mesajı yaz bölümünde hazır taslak seçimi, yazı biçimi düğmeleri, emoji ve duyuru metni bulunur.',
      '2. Dosya ve butonlar bölümünde görsel, GIF ya da video ekleme ve butonlar bulunur; ikisi de isteğe bağlıdır.',
      '3. Kime ve ne zaman bölümünde kitle seçimi ile zamanlama yan yana durur.',
      '4. Dene ve gönder bölümünde “Önce bana gönder” ve gönder düğmesi bulunur. Gönder düğmesinin yanında seçilen kitle ve gönderim zamanı (hemen ya da seçilen saat) yazar.',
      'Alttaki “Duyurular ve sonuçları” kartının başlığında toplam duyuru sayısı görünür.',
    ],
    facts: [
      { label: 'Yazılı duyuruda en fazla karakter', value: '3.500 (kodda sabit)' },
      { label: 'Görselli/videolu duyuruda en fazla karakter', value: '1.024 (Telegram sınırı, kodda sabit)' },
      { label: 'Duyuru başına en fazla buton', value: '6 (kodda sabit)' },
    ],
    notes: ['Gönderim, zamanlama ve kitle sayımının çalışma şekli değişmedi; sadece ekran düzeni değişti.'],
  },
  {
    id: '2026-12-06-post-merkezi-adimlar',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → Postlar → Yeni post',
    title: 'Yeni post formu üç adıma ayrıldı',
    summary: 'Yeni post formu artık alt alta yedi kart değil; 1. İçerik, 2. Hedef, 3. Gönder adımlarından oluşuyor. Önizleme sağda sabit duruyor.',
    body: [
      '1. İçerik adımında yazı, medya ve butonlar; 2. Hedef adımında gönderecek bot, kanal/grup seçimi ve post seçenekleri; 3. Gönder adımında deneme gönderimi, şimdi ya da ileri bir zamanda gönderme, taslak ve şablon kaydı bulunur.',
      'Adımlar arasında geçiş yapınca yazdıklarınız kaybolmaz. Her adımın altındaki “Sonraki adım” düğmesi bir sonraki adımı açar. Adım sekmesinde seçilen hedef sayısı, içerik doluysa “hazır”, gönderimi engelleyen bir sorun varsa “!” işareti görünür.',
      'Gönder adımında post boşsa ya da hedef seçilmediyse hangi adıma dönülmesi gerektiği yazılır.',
    ],
    notes: ['Gönderim, zamanlama, taslak ve şablonların çalışma şekli değişmedi; sadece ekran düzeni değişti.'],
  },
  {
    id: '2026-12-06-gonderilenler-suzgec',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram → Postlar → Gönderilenler',
    title: 'Gönderilenler listesinde arama ve süzgeç',
    summary: 'Gönderilenler listesinin üstüne arama kutusu, Kaynak ve Bot süzgeçleri eklendi. Her postun gittiği sohbetler tek satırlık özette toplanıyor. Zamanlı postlar ekranı da düzenlendi: üstte Bekleyen / Biten ve hatalı / Hepsi süzgeci (sayılarıyla) ve ada göre arama var, bekleyenler en yakın zamandan başlar, hatalı post varsa üstte uyarı çıkar, takvim listenin altında açılır kapanır.',
    body: [
      'Ara kutusu postun yazısında ve gönderildiği sohbetin adında arar. Kaynak süzgeci panelden, otomasyondan ya da panel dışından gelen postları ayırır. Bot süzgeci tek bir botun postlarını gösterir.',
      'Süzgeç sadece ekrana yüklenmiş postlarda çalışır. Aradığınız post görünmüyorsa listenin altındaki "Daha eski postları göster" ile daha eskileri yükleyin.',
      'Her postun altında "N sohbete gönderildi" satırı yer alır; "Göster" ile sohbet listesi açılır. Gönderimi sorunlu olan postlarda liste açık gelir ve sorunlu gönderim sayısı kırmızı yazılır.',
      'Listenin açıklama metni "Bu listede neler var?" başlığının altına taşındı. "Başka hedefe ya da tekrar gönder" düğmesinin adı "Tekrar gönder" oldu; düğmenin yaptığı iş aynı.',
    ],
    notes: ['Düzenleme, tekrar gönderme, taslağa kopyalama, silme ve sabitleme işlemleri değişmedi.'],
  },
  {
    id: '2026-12-05-telegram-bolum-duzeni',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Telegram',
    title: 'Telegram bölümünde arama, bölüm haritası ve sekme açıklamaları',
    summary: 'Telegram bölümünün en üstüne arama kutusu ve "Tüm bölümler" haritası eklendi. Her sekmenin altında ne işe yaradığı tek satırla yazıyor. Bazı sekmelerin adı ve yeri değişti.',
    facts: [
      { label: 'Aramada gösterilen en fazla sonuç', value: '8 bölüm (kodda sabit)' },
      { label: 'Telegram bölümündeki grup sayısı', value: '5: Postlar, Botlar, Kanallar & kaynaklar, Koruma & destek, Durum (kodda sabit)' },
    ],
    body: [
      'Arama kutusu sekme adının yanında sekmenin içindeki işleri de tanır. Örneğin "sponsor grubu", "oran kaynağı", "bot ekle", "ban", "DM" ya da "zamanla" yazınca ilgili sekme çıkar. Enter ilk sonucu açar.',
      '"Tüm bölümler" düğmesi bütün grupları ve sekmeleri tek ekranda, açıklamaları ve çalışma ışıklarıyla gösterir. Hata veren sekmenin altında hatanın sebebi yazar. Sekmeye basınca doğrudan o sekme açılır.',
      '"Bağlantı & Cron" sekmesinin adı "Bot ekle & aktarım" oldu. İçi aynı: bot tokenı ekleme, kanal aktarımı ve cron adresi.',
      '"Koruma" grubunun adı "Koruma & destek" oldu. Destek botuyla birlikte kullanıldığı için "Destek menüsü" sekmesi Botlar grubundan bu gruba taşındı.',
      'Telegram Merkezi içindeki 10 sekme iki gruba ayrıldı. "Günlük iş" grubunda Özet, Destek, Kayıtlar ve Temizlik var. "Grup ayarları" grubunda Kurulum, Bekçi, Koruma, Oto Cevap, Sayaç ve Ayar geçmişi var. Telegram Merkezi artık "Özet" sekmesiyle açılır. Burada da arama kutusu ve "Tüm bölümler" düğmesi var, her sekmenin altında ne işe yaradığı yazar. Eski linkler aynı sekmeyi açar.',
      'Bekçi sekmesi dört alt bölüme ayrıldı: Yeni gelenler, Küfür ve flood, Link ve reklam, Grup kuralları. Oto Cevap sekmesi de dörde ayrıldı: \'site\' cevabı, \'sponsor\' cevabı, Kendi kuralların, Karşılama. "Bekçi açık" ve "Oto cevap açık" düğmeleri ile Kaydet her alt bölümde görünür. Kaydet bütün alt bölümleri birlikte kaydeder. Oto Cevap\'taki bekleme süresi (aynı cevabın tekrar atılması için gereken saniye) en üste, aç/kapa düğmesinin yanına taşındı. Ayarların hiçbiri değişmedi.',
      'Koruma sekmesi üç alt bölüme ayrıldı. "Şu an" bölümünde açık kilitler, son dakikalarda girenleri toplu çıkarma ve şüpheli hesaplar var. "Genel ayarlar" bölümünde baskın modu, toplu ekleme, yorum kalkanı, yeni üye kuralları, sessiz saatler ve alarmlar var; hepsi tek "Koruma ayarlarını kaydet" düğmesiyle kaydedilir. "Gruba özel" bölümünde bir grubu genelden farklı ayarlarsın. Moderatör sadece "Şu an" bölümünü görür. Sayaç sekmesinde "Mesaj sayacı açık" düğmesi artık Kaydet ile aynı kartta. Önceden düğmeyi açıp kaydetmeyen ayarı açtığını sanabiliyordu. Kaydedilmemiş değişiklik varsa kartta yazar. Haftalık ödüllerin hangi sıraya kaç KC olduğu yazdıkça gösterilir; boş, sıfır ya da sayı olmayan değer kaydedilmez.',
      'Özet sekmesi dört alt bölüme ayrıldı: "Bu hafta" (son 7 günün sayıları ve pazartesi raporu, ilk açılan bölüm), "Üye ara", "Güven puanı" ve "Yasaklılar". Kayıtlar sekmesinin üstüne tek tıkla işlem türü seçme düğmeleri eklendi (seçince liste hemen süzülür). Tarih alanları "Tarih aralığı" altında kapalı durur.',
      'Temizlik sekmesi dört alt bölüme ayrıldı: "Kişinin mesajları" (bir kişinin son 48 saatteki mesajlarını bütün gruplardan siler, ilk açılan bölüm), "Silinmiş hesaplar", "Tüm geçmiş" (sadece ana yönetici) ve "Komutlar". Çalışan temizliklerin ilerlemesi her bölümün üstünde görünür. Uzun açıklamalar kısa maddelere bölündü.',
      'Ayar geçmişi sekmesinde değişiklik listesi en üste alındı. Ayar adı, kişi ya da değerle arama ve kişiye göre süzme eklendi. Liste 20 kayıt halinde gelir, "kayıt daha göster" düğmesiyle devamı açılır. Uzun değişikliklerde ilk 6 satır görünür, kalanı "değişiklik daha göster" ile açılır. Ayar yedeği (indir / yükle) en alta indi.',
      'Telegram kartlarındaki uzun açıklamalar kısaltıldı: kartta sadece ilk cümle görünür, devamı "Ayrıntı" düğmesiyle açılır, "Kısalt" ile kapanır. Kart başlığı formdan çizgiyle ayrıldı. Ayarların yeri ve işleyişi değişmedi.',
      'Oran botu ekranı (Telegram → Botlar → Oran botu) dört alt bölüme ayrıldı: "Kurulum" (bot ve kanalımız), "Kaynaklar" (kaynak site kanalları ve ortak değiştirme kuralları), "Kuyruk & test" (bekleyen/atlanan postlar ve elle deneme) ve "Oranlar" (paylaşılan oranlar ve sonuçları). Bot kuruluysa ekran "Kaynaklar" bölümüyle açılır. Bölüm değiştirmek kaydedilmemiş yazıyı silmez.',
    ],
    steps: [
      'Panel → Telegram bölümünü aç.',
      'Üstteki kutuya yapmak istediğin işi yaz ya da "Tüm bölümler" düğmesine bas.',
      'Listeden sekmeye bas, sekme açılır.',
    ],
    notes: [
      'Ayarlar, botlar ve izinler değişmedi. Sadece sekmelerin adı, yeri ve açıklaması değişti.',
      'Eski adresler (s=mirror, s=supportmenu ve diğerleri) aynı sekmeyi açmaya devam eder.',
    ],
    where: { label: 'Telegram', href: '/panel?b=telegram' },
  },
  {
    id: '2026-12-05-blackjack-bahsi-tekrarla',
    date: '2026-12-05',
    kind: 'duzeltme',
    area: 'Oyunlar → Blackjack',
    title: 'Blackjack: bahis yeni ele kendiliğinden geçmiyor, "Bahsi tekrarla" düğmesi geldi',
    summary: 'El bitince oyuncunun koltuğu korunur ama coin kendiliğinden düşmez. Yeni elde son bahis "Bahsi tekrarla" düğmesiyle tek dokunuşta geri konur.',
    body: [
      'Önceden el biter bitmez aynı bahis (ana bahis ve yan bahisler) yeni ele kendiliğinden konuyor ve coin üyeye sorulmadan düşüyordu. Artık yeni el boş başlar; üyenin son bahsi sadece hatırlanır.',
      'Bahis süresinde çip tepsisinin üstünde "Bahsi tekrarla · X KC" düğmesi çıkar. Basılınca son elin ana bahsi ve yan bahisleri birlikte konur ve coin o anda düşer. Bakiye yan bahislere yetmezse sadece ana bahis konur. Ana bahse de yetmezse düğme pasif kalır.',
      'Düğme sadece yuvarlaklar boşken görünür. Üye yeni çip koyarsa düğme kaybolur; bahsini kendisi düzenler.',
      'Hiç bahis koymayan oyuncu o eli izler ve koltuğu korunur. Bahis koymadan art arda belirli sayıda el geçen oyuncu eskisi gibi masadan kaldırılır.',
    ],
    facts: [
      { label: 'Tekrarlanan tutar', value: 'Üyenin son oynadığı elin ana bahsi + yan bahisleri (kodda sabit)' },
      { label: 'Masadaki çip değerleri', value: 'Oyunlar → Blackjack → bahis seçenekleri. Son bahis artık listede yoksa düğme "yeni çip seç" uyarısı verir' },
      { label: 'Bahis koymadan masadan kaldırılma', value: 'Art arda boş geçen el sınırı kodda sabit (MAX_IDLE_HANDS), panelden değişmez' },
    ],
    notes: ['Sadece tür denetiminden geçti; gerçek masada, giriş yapmış üyeyle ve telefonda henüz denenmedi.'],
  },
  {
    id: '2026-12-05-blackjack-telefon-masa',
    date: '2026-12-05',
    kind: 'duzeltme',
    area: 'Oyunlar → Blackjack',
    title: 'Blackjack masası telefonda daha uzun: kartlar ve koltuklar üst üste binmiyor',
    summary: 'Telefonda Blackjack masası 6:5 yerine 4:5 oranında çizilir. Oyuncunun kartları krupiyenin yazısının, "Sırada" etiketi de "Masadan kalk" düğmesinin üstüne binmez.',
    body: [
      'Telefonda (640 px altı) masa daha uzun çizilir. Altı koltuk, krupiye eli ve oyuncu kartları birbirinden ayrı durur. Krupiye satırı ("Krupiye 10 · 1 kapalı") her zaman okunur.',
      'Tablet ve masaüstünde masa değişmedi; 16:9 oranında kalır.',
    ],
    facts: [
      { label: 'Telefonda masa oranı', value: '4:5 (kodda sabit, panelden değişmez)' },
      { label: 'Telefon sayılan genişlik', value: '640 px altı (kodda sabit, panelden değişmez)' },
    ],
    notes: ['Canlı sitede sahte masa verisiyle 390 px genişlikte denendi; gerçek masada ve gerçek telefonda denenmedi.'],
  },
  {
    id: '2026-12-05-alti-tespit',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Telegram · Turnuvalar · Üyeler · Blackjack · Bonuslar',
    title: 'Kontrol sonrası altı düzenleme: sponsor/site butonları, turnuva DM, Telegram araması, Blackjack, çoklu bonus türü',
    summary: 'Botun "sponsor" ve "site" cevabındaki butonlar panelden düzenlenir; turnuva DM\'i Telegram\'ı bağlı tüm üyelere gidebilir; Blackjack kartları ve çipleri düzeldi; bir bonusa birden fazla tür verilebilir.',
    body: [
      'Sponsor ve site cevabı: Üye kanalda "sponsor" ya da "site" yazınca botun gönderdiği butonlar artık Telegram Merkezi\'ndeki Otomatik cevap kartından düzenlenir. Butonlar eklenebilir, çıkarılabilir, sırası değiştirilebilir. Sponsor cevabı iki şekilde gönderilebilir: tek mesajda buton listesi ya da her sponsor için ayrı, görselli kart. Her sponsor için açık/kapalı, buton yazısı, link, görsel ve açıklama ayrı ayrı girilir. Linkler http(s) ile başlamalıdır.',
      'Turnuva DM: Turnuva kartındaki Telegram\'da duyur kutusunda "Tüm üyelere DM" seçeneği eklendi. İşaretlenirse duyuru, turnuvaya katılmamış olsa bile Telegram hesabını bağlamış her üyeye gider. Katılımcılara giden gönderimle birleştirilir, kimseye iki kez gitmez. Seçenek varsayılan olarak kapalıdır.',
      'Telegram ile üye arama: Üyenin Telegram kullanıcı adı, attığı her mesajda güncellenir. Panelde numarayla arama yapıldığında hesabın güncel herkese açık adı Telegram\'a sorulur. @ad ile aramada bulunan ilk 10 hesabın adı da Telegram\'dan yenilenir.',
      'Blackjack: Kartın değeri ve sembolü artık sol üst ve sağ alt köşede görünür, böylece ikiye katlandığında alttaki kartların değeri kapanmaz. Çiplerin üstünde değeri yazar. Pottaki çipin rengi, konulan toplam tutara uyar (örneğin 10\'luk çip 5 kez konursa pot 50\'lik çip renginde görünür). Koltukta ana bahis "Ana" etiketiyle, yan bahisler kendi etiketleriyle ayrı gösterilir. Kapalı kartla ikiye katlamada üçüncü kart kapalı dağıtılır; değeri krupiye elini bitirip kartı açana kadar gösterilmez.',
      'Bonus türleri: Bonus düzenlerken hazır türlerden birden fazlası işaretlenebilir (örneğin Yatırım ve Freespin). Elle yazarken türler virgülle ayrılır. Sitede bonus, seçilen her türün kategorisinde görünür.',
    ],
    notes: [
      'Gerçek Telegram\'da, canlı masada ve canlı panelde denenmedi; sadece tür denetiminden geçti.',
      'Masada her koltuktaki yan bahisler daha önce de ayrı etiketlerle gösteriliyordu. Bu güncellemede ana bahis de koltukta ayrı etiket aldı.',
    ],
  },
  {
    id: '2026-12-05-genel-bakis-sekmeleri',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Genel bakış',
    title: 'Genel bakış sadeleşti: ayrıntılar sekmelere taşındı',
    summary: 'Üstte sistem durumu, ana rakamlar, grafik, ajanda ve bekleyen işler duruyor. Diğer kartlar artık alttaki dört sekmede.',
    body: [
      'Genel bakış sayfasında daha önce on bir kart alt alta sıralanıyordu. Sayfanın üst kısmı aynı kaldı: sistem şeridi, ana rakamlar, trend grafiği, ajanda ve bekleyen işler.',
      'Diğer kartlar alttaki sekmelere taşındı. "Trafik ve oyunlar" sekmesinde sponsorlar, üyelerin geldiği yerler, oyunlar, saat ısı haritası ve kayıtlar var. "Ekonomi ve üyeler" sekmesinde coin ekonomisi, geri dönen üyeler ve üye durumları var. "Kanallar" sekmesinde Telegram, kısa linkler ve Stüdyo var. "İşlem kaydı" sekmesinde son panel işlemleri var.',
      'Hiçbir kart kaldırılmadı ve hiçbir rakam değişmedi. Tarih aralığı seçimi bütün sekmelerdeki rakamlara uygulanır.',
    ],
    notes: ['Sayfa açıldığında "Trafik ve oyunlar" sekmesi seçili gelir. Seçilen sekme kaydedilmez, sayfa yenilenince yine bu sekme açılır.'],
    where: { label: 'Genel bakış', href: '/panel' },
  },
  {
    id: '2026-12-05-odul-ayarlari-sekmeleri',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Ödül ayarları',
    title: 'Ödül ayarları dört sekmeye ayrıldı',
    summary: 'Özet ve tahmin, Şans çarkı, Gizemli sandık ve Zar at artık ayrı sekmelerde. Kaydet düğmesi dört sekmedeki değişiklikleri birlikte kaydeder.',
    body: [
      'Ödül ayarları bölümünde ödül tahmini ve üç mini oyunun ayarları daha önce tek sayfada alt alta duruyordu. Artık dört sekme var: "Özet ve tahmin", "Şans çarkı", "Gizemli sandık" ve "Zar at".',
      'Sekme değiştirmek girilen değerleri silmez. Alttaki "Kaydet" düğmesi dört sekmedeki bütün değişiklikleri tek seferde kaydeder. Bir sekmede değişiklik yapıp kaydetmeden başka sekmeye geçmek sorun değildir.',
      'Siteden gizlenen mini oyunun sekme adının yanında "gizli" yazar. Ayarların kendisi, sınırlar ve "Varsayılana dön" düğmesi değişmedi.',
    ],
    steps: [
      'Ödül ayarları bölümünü açın.',
      'Düzenlemek istediğiniz oyunun sekmesine geçin (Şans çarkı, Gizemli sandık ya da Zar at).',
      'Değerleri değiştirin ve alttaki "Kaydet" düğmesine basın.',
      'Değişikliğin ödül tahminine etkisini "Özet ve tahmin" sekmesinden kontrol edin.',
    ],
  },
  {
    id: '2026-12-05-sosyal-medya-sekmeleri',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Sosyal medya',
    title: 'Sosyal medya bölümü üç sekmeye ayrıldı',
    summary: 'Hesaplar ve kanallar, üye hesap doğrulama ve etkinlikler artık ayrı sekmelerde. Bekleyen sayılar sekme adında görünür.',
    body: [
      'Sosyal medya bölümünde resmi hesap linkleri, Telegram kanalları, API ayarları, üye hesap doğrulama, etkinlik ekleme ve katılım onayı daha önce tek sayfada alt alta duruyordu. Artık üç sekme var: "Hesaplar ve kanallar", "Hesap doğrulama" ve "Etkinlikler".',
      'Onay bekleyen üye hesabı varsa sayısı "Hesap doğrulama (2)" gibi sekme adında yazar. Onay bekleyen etkinlik katılımı varsa sayısı "Etkinlikler (3)" gibi yazar.',
      'API anahtarları eskisi gibi sadece ana yöneticiye görünür ve "Hesaplar ve kanallar" sekmesindedir. Ayarların kendisi ve onay işlemleri değişmedi.',
    ],
    steps: [
      'Sosyal medya bölümünü açın.',
      'Resmi hesap linklerini ve Telegram kanallarını "Hesaplar ve kanallar" sekmesinden düzenleyin.',
      'Üyelerin bağladığı hesapları "Hesap doğrulama" sekmesinden onaylayın ya da reddedin.',
      'Yeni etkinlik eklemek ve katılımları onaylamak için "Etkinlikler" sekmesine geçin.',
    ],
  },
  {
    id: '2026-12-05-gorevler-sekmeleri',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Görevler',
    title: 'Görevler bölümü iki sekmeye ayrıldı',
    summary: 'Görev listesi ile onay bekleyen talepler artık ayrı sekmelerde. Bekleyen talep sayısı sekme adında görünür.',
    body: [
      'Görevler bölümünde görev listesi ile üyelerin onay bekleyen talepleri daha önce aynı ekranda yan yana duruyordu. Artık "Görev listesi" ve "Onay bekleyenler" adında iki ayrı sekme var.',
      'Onay bekleyen talep varsa sayısı sekme adında parantez içinde yazar, örneğin "Onay bekleyenler (3)". Yayındaki görev, otomatik görev ve toplam puan özeti de bu sekmede görünür.',
      'Görevlerin kendisi, ödülleri ve onaylama/reddetme işlemleri değişmedi.',
    ],
    steps: [
      'Görevler bölümünü açın.',
      'Görev eklemek ya da düzenlemek için "Görev listesi" sekmesini kullanın.',
      'Üye taleplerini onaylamak ya da reddetmek için "Onay bekleyenler" sekmesine geçin.',
    ],
  },
  {
    id: '2026-12-06-oyunlar-sekmeler',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Oyunlar',
    title: 'Oyunlar bölümü sekmelere ayrıldı: ayarlar en başta',
    summary:
      'Oyunlar bölümündeki dört büyük blok (istatistik, masa ölçümleri, açık masalar, oyun ayarları) eskiden alt alta duruyordu ve oyun ayarlarına ulaşmak için sayfanın en altına inmek gerekiyordu. Artık her biri kendi sekmesinde.',
    body: [
      '"Oyun ayarları" sekmesi ilk açılan sekmedir: oyun kartları, bahis sınırları, bot ayarları burada.',
      '"Açık masalar" sekmesinin adında o an açık masa sayısı yazar.',
      '"İstatistik" sekmesinde oyun istatistikleri ve masa ölçümleri birlikte durur.',
      '"Masa doluluğu" ve "Masa temaları" sekmeleri yerinde kaldı.',
    ],
    steps: ['Sol menüden Oyunlar bölümünü açın.', 'Üstteki sekmelerden istediğiniz bölüme geçin.'],
    notes: ['Hiçbir ayar, değer ya da yetki değişmedi; sadece ekranın düzeni değişti.'],
  },
  {
    id: '2026-12-06-panel-haritasi',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Panel menüsü',
    title: 'Panel haritası: bütün bölümler tek pencerede, aranabilir',
    summary:
      'Menünün üstüne "Panel haritası" düğmesi eklendi. Bütün bölümler açıklamalarıyla tek pencerede listelenir; arama kutusuna yazılan kelime bölüm adında, grubunda ya da açıklamasında geçiyorsa bölüm gösterilir.',
    body: [
      'Bölüm rehberi daha önce sadece Genel bakış sayfasında, kapalı bir kutu içinde duruyordu ve içinde arama yoktu.',
      'Artık her sayfadan menüdeki "Panel haritası" düğmesiyle açılır. Pencere sağdan açılır, bir bölüme basınca pencere kapanır ve o bölüm açılır.',
      'Genel bakış sayfasındaki "Bölüm rehberi" kutusunda da aynı arama kutusu var.',
      'Harita sadece bölüm adlarını ve açıklamalarını arar. Bir ayarın kendisini (örneğin bir alanın adını) aramak için menünün üstündeki arama kutusu (Ctrl K) kullanılmaya devam eder.',
    ],
    steps: [
      'Sol menüde "Genel bakış" altındaki "Panel haritası" düğmesine basın.',
      'Arama kutusuna bir kelime yazın (örneğin "çark" ya da "bildirim").',
      'Listelenen bölüme basın; pencere kapanır ve bölüm açılır.',
    ],
    notes: ['Haritada sadece hesabınızın yetkisi olan bölümler görünür. Yetkiler değişmedi.'],
  },
  {
    id: '2026-12-06-blackjack-kart-kosesi',
    date: '2026-12-06',
    kind: 'duzeltme',
    area: 'Oyunlar → Blackjack',
    title: 'Blackjack kartlarında değer sol üst köşede',
    summary:
      'Kartlar üst üste dizildiğinde alttaki kartların değeri görünmüyordu. Değer ve sembol artık her kartın sol üst köşesinde yazıyor, el toplamı etiketi de kartların üstünde duruyor.',
    body: [
      'Gece yapılan blackjack yenilemesinde kartlar gerçek masadaki gibi üst üste dizilmeye başladı. Ancak kartın değeri sadece ortada yazdığı için üstteki kart alttakinin değerini kapatıyordu.',
      'Her kartın sol üst köşesine değer (A, 2-10, J, Q, K) ve sembol eklendi, ortada büyük sembol kaldı. Böylece dizilen kartların hepsinin değeri okunuyor.',
      'El toplamını gösteren yuvarlak etiket (örneğin "6/16") bazı ellerde kartın arkasında kalıp kesiliyordu. Etiket artık her zaman kartların üstünde görünüyor.',
    ],
    steps: [
      'Blackjack masasına oturup bir el oynayın.',
      'Üç ya da daha fazla kart çekildiğinde alttaki kartların sol üst köşesinde değerin göründüğünü kontrol edin.',
      'As içeren bir elde toplamın iki değerli yazıldığını (örneğin 6/16) ve etiketin kesilmediğini kontrol edin.',
    ],
    notes: ['Oyun kuralları, ödemeler ve dağıtım sırası değişmedi; değişiklik sadece kartın görünüşünde.'],
    where: { label: 'Blackjack masası', href: '/oyunlar/blackjack' },
  },
  {
    id: '2026-12-06-blackjack-masa-yenileme',
    date: '2026-12-06',
    kind: 'gelistirme',
    important: true,
    area: 'Oyunlar · Canlı Blackjack',
    title: 'Canlı Blackjack: anında oturma, çip tepsisi, face down ikiye katlama ve yeni kart düzeni',
    summary:
      'Boş koltuğa dokunan üye hemen oturur ve önüne renkli çipler gelir. Çip seçilip ana bahis, Perfect Pairs (solda) ve 21+3 (sağda) alanlarına basılarak bahis konur. Face down ikiye katlama, soft el yazısı (6/16), koltuk sırasıyla karar, kart shoe\'su ve atılan kart tepsisi eklendi.',
    facts: [
      { label: 'Çip tutarları', value: 'Masanın bahis seçenekleriyle aynıdır, küçükten büyüğe sıralanır ve en fazla 6 renk kullanılır (Oyunlar → Oyun ayarları & masalar → Blackjack → bahis seçenekleri)' },
      { label: 'Karar sırası', value: 'Koltuk 1\'den koltuk 6\'ya doğru (kodda sabit)' },
      { label: 'Yan bahis sonucu', value: 'Kartlar dağıtıldıktan sonra, ilk karar anında gösterilir (kodda sabit)' },
      { label: 'Face down ikiye katlama', value: 'Normal ikiye katlamayla aynı şartlarda açıktır; üçüncü kart kapalı gelir ve el sonunda açılır (kodda sabit)' },
      { label: 'Soft el yazısı', value: 'As içeren soft ellerde iki değer yazılır (ör. As + 5 = 6/16). As + 10 değerli kart Blackjack yazar (kodda sabit)' },
    ],
    body: [
      'Oturma: Üye boş koltuğa dokunduğunda bahis sorulmadan hemen oturur. Koltuğun önünde çip tepsisi açılır; çipler değere göre farklı renktedir. Üye bir çip seçer, ardından ana bahis yuvarlağına ya da yan bahis alanlarına basar. Her basış seçili çip kadar bahis ekler. Ana bahis yuvarlağı büyütülmüştür.',
      'Yan bahisler: Perfect Pairs ana bahsin solunda, 21+3 sağındadır. Sonucu artık kartlar dağıtılmadan önce görünmez; kartlar dağıtılıp ilk karar anı geldiğinde kazandı/kaybetti olarak gösterilir.',
      'Karar sırası: Kartlar dağıtıldıktan sonra karar sırası koltuk 1\'den başlayıp koltuk 6\'ya doğru ilerler. Önce karar veren oyuncuya kart verilmesi durumu kaldırılmıştır.',
      'Face down: Oyuncu "Face down" ile bahsini ikiye katlayabilir. Üçüncü kart kapalı gelir, ikinci kartın sol üstüne konur ve el sonuçlanırken açılır. Kazanç/kayıp açılan karta göre hesaplanır.',
      'Kart düzeni: İkinci ve sonraki kartlar yan yana değil, her biri bir öncekinin sol üstündeki değeri kapatmayacak şekilde üst üste dizilir. Kartlar masadaki kart shoe\'sundan çıkar; el bitince ekranın solundaki atılan kart tepsisine animasyonla toplanır.',
    ],
    notes: [
      'Ödeme oranları, kasa kuralları ve bahis sınırları değiştirilmemiştir.',
      'Gerçek kalabalık masada ve gerçek telefonda henüz denenmemiştir; sorun görülürse ekran görüntüsüyle bildirilmelidir.',
    ],
    where: { label: 'Oyun ayarları & masalar', href: '/panel?b=games' },
  },
  {
    id: '2026-12-06-market-sponsor-ve-coin-yetiyor',
    date: '2026-12-06',
    kind: 'yeni',
    area: 'Site · Market',
    title: 'Markette sponsor süzgeci ve "Coinim yetiyor" sekmesi',
    summary:
      'Sponsor ödüllerinde "Tüm sponsorlar" ve her sponsorun adı ayrı seçenek olarak görünür; sponsor seçilince yalnız onun ödülleri listelenir. Yeni "Coinim yetiyor" sekmesi, üyenin bakiyesinin o an yettiği ürünleri gösterir.',
    facts: [
      { label: 'Sponsor seçenekleri', value: 'Sponsor ödülü olan her sponsor otomatik listelenir; ayrı ayar yoktur (Üyeler → Market → ürünün sponsoru)' },
      { label: 'Coinim yetiyor', value: 'Fiyatı (indirim dahil) üyenin bakiyesine eşit ya da altında olan, stokta bulunan ürünler (kodda sabit)' },
    ],
    body: [
      'Sponsor ödülleri sekmesinde üstte "Tüm sponsorlar" ve sponsor adları yer alır. Seçim sayfa adresine yazılır (`?sponsor=`), böylece sponsor bazlı link paylaşılabilir.',
      '"Coinim yetiyor" sekmesi giriş yapmış üyenin bakiyesine göre hesaplanır ve sayacı sekmenin yanında görünür.',
    ],
    where: { label: 'Market', href: '/panel?b=market' },
  },
  {
    id: '2026-12-06-uyelik-telefon-kurali',
    date: '2026-12-06',
    kind: 'duzeltme',
    area: 'Site · Üyelik',
    title: 'Üyelikte telefon numarası kuralı',
    summary:
      'Telefon numarası zorunlu değildir; ancak yazılırsa 90 ile başlayan geçerli bir Türkiye cep numarası olmalıdır. Rastgele sayılar artık kabul edilmez.',
    facts: [
      { label: 'Biçim', value: '90 5XX XXX XX XX, toplam 12 rakam (kodda sabit)' },
      { label: 'Boş bırakma', value: 'Serbesttir (kodda sabit)' },
      { label: 'Reddedilen örnekler', value: 'Tamamı aynı rakam (90 5555555555 gibi), 90 ile başlamayan ya da eksik/fazla rakamlı numaralar (kodda sabit)' },
    ],
    body: [
      'Kural hem kayıt formunda hem sunucuda uygulanır; form atlansa bile hatalı numara kaydedilmez. Boşluk, tire gibi işaretler yok sayılır.',
    ],
    notes: ['Mevcut üyelerin daha önce kaydedilmiş numaraları değiştirilmemiştir.'],
  },
  {
    id: '2026-12-06-destek-botu-menu-duzenleme',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Telegram · Destek botu',
    title: 'Destek botu /start menüsü: sponsor butonları ve konular düzenlenebilir',
    summary:
      'Destek menüsünde her sponsor butonunun sırası, yazısı, rengi, premium emojisi ayrı ayrı ayarlanabilir ve buton gizlenebilir. Konu butonları eklenebilir, silinebilir, yeniden adlandırılabilir ve sıralanabilir.',
    facts: [
      { label: 'Konu sayısı', value: 'En fazla 20 konu (kodda sabit)' },
      { label: 'Buton yazısı', value: 'Telegram buton yazısı sınırıyla aynı (kodda sabit)' },
      { label: 'Sıra ve görünüm', value: 'Telegram → Botlar → Destek menüsü → Sponsor butonları / Konu butonları' },
    ],
    body: [
      'Sponsor butonu yazısı boş bırakılırsa sponsorun adı kullanılır; rengi boşsa genel sponsor rengi uygulanır.',
      'Konu listesi boş bırakılırsa Destek ayarlarındaki konular kullanılır.',
    ],
    steps: [
      'Telegram → Botlar → Destek menüsü bölümünü açın.',
      'Sponsor butonlarında okla sıralayın, yazı/renk/emoji girin, gerekirse "Görünür/Gizli" ile gizleyin.',
      'Konu butonlarında "Konu ekle" ile ekleyin, çöp kutusuyla silin, oklarla sıralayın.',
      'Sağdaki önizlemeyi kontrol edip kaydedin.',
    ],
    notes: ['Yeni sponsor eklemek ya da silmek için Telegram Merkezi → Destek → Sponsorlar listesi kullanılmaya devam eder.'],
    where: { label: 'Destek menüsü', href: '/panel?b=telegram' },
  },
  {
    id: '2026-12-06-panel-menu-duzeni',
    date: '2026-12-06',
    kind: 'gelistirme',
    area: 'Panel · Menü',
    title: 'Panel menüsü: sabitlenen bölümler, son açılanlar ve açılır kapanır gruplar',
    summary:
      'Sık kullanılan bölümler yıldızla menünün en üstüne sabitlenebilir, son açılan bölümler ayrı listede görünür ve menü grupları kapatılarak menü kısaltılabilir.',
    facts: [
      { label: 'Sabitlenen bölüm', value: 'En fazla 8 (kodda sabit)' },
      { label: 'Son açılanlar', value: 'Son 5 bölüm (kodda sabit)' },
      { label: 'Saklandığı yer', value: 'Kullanılan cihaz ve tarayıcı; her personelin kendi cihazına özeldir (kodda sabit)' },
    ],
    body: [
      'Menüde bir bölümün üzerine gelindiğinde sağda yıldız görünür; yıldıza basılınca bölüm "Sabitlenenler" grubuna eklenir. Tekrar basılınca kaldırılır.',
      'Grup başlığına basılınca grup kapanır ya da açılır. Kapalı grupta bekleyen iş varsa sayısı başlıkta gösterilir. Açık olan bölümün grubu her zaman açık kalır.',
      'Bölüm üzerine gelindiğinde ne işe yaradığı kısa açıklamayla görünür. Arama (Ctrl K) önceki gibi çalışır ve aramada bütün gruplar açılır.',
    ],
    notes: ['Bölümlerin yerleri, yetkiler ve ayarlar değiştirilmemiştir.'],
  },
  {
    id: '2026-12-05-tavla-bot-sunucu-zari',
    date: '2026-12-05',
    kind: 'gelistirme',
    important: true,
    area: 'Oyunlar · Tavla (bota karşı)',
    title: 'Tavla bot maçında zar ve sonuç artık sunucu tarafından belirlenmektedir',
    summary:
      'Bota karşı Tavla maçında zarlar sunucudan gelir ve galibiyet ödenmeden önce sunucu maçı oyuncunun hamleleriyle baştan oynatarak doğrular. Tarayıcıdan gönderilen sahte "kazandım" sonucu artık ödeme almaz.',
    facts: [
      { label: 'Galibiyet sınırı', value: 'Tavla için yeni bir galibiyet ya da kazanç sınırı eklenmemiştir (kodda sabit)' },
      { label: 'Doğrulanamayan galibiyet', value: 'Ödenmez, maç kayıp sayılır (kodda sabit)' },
      { label: 'Zar bağlantı denemesi', value: 'Zar alınamazsa 8 kez yeniden denenir (kodda sabit)' },
    ],
    body: [
      'Daha önce bot maçında zarı, taşları ve kazananı oyuncunun tarayıcısı belirliyor, sunucu yalnızca bildirilen sonuca güveniyordu. Bu açık, sonucu elle değiştirerek coin kazanılmasına imkân veriyordu.',
      'Artık her maçın zarları sunucuda saklanan gizli bir anahtardan üretilir. Oyuncu kazandığında hamle kaydı sunucuya gönderilir; sunucu aynı zarlarla ve aynı bot hamleleriyle maçı yeniden oynatır, sonuç tutmazsa ödeme yapılmaz.',
      'Oyuncuya görünen masa, kurallar ve oyun akışı değişmemiştir.',
    ],
    notes: [
      'Okey bot maçı henüz bu sisteme geçmemiştir; ayrı bir güncellemeyle eklenecektir.',
      'Bilardo, Kafa Topu ve Kafa Basketbolu için mevcut günlük bot kârı sınırı geçerliliğini korumaktadır.',
    ],
  },
  {
    id: '2026-12-05-duyuru-personel-kontrolu',
    date: '2026-12-05',
    kind: 'yeni',
    important: true,
    area: 'Panel · Güncellemeler',
    title: 'Her duyurunun personel tarafından kontrol edilmesi zorunlu hale getirilmiştir',
    summary:
      'Ana yönetici dışındaki her personel, her duyuruyu açarak anlatılan değişikliği kontrol etmek ve "Sorun yok" ya da "Sorun bildir" seçeneğiyle yanıtlamak zorundadır. Sorun bildirimi not ve ekran görüntüsüyle yapılabilir; tüm yanıtlar yalnızca ana yönetici tarafından görülür.',
    facts: [
      { label: 'Kimler kontrol eder', value: 'Ana yönetici dışındaki tüm aktif personel hesapları (kodda sabit)' },
      { label: 'Not uzunluğu', value: 'En az 5, en fazla 4.000 karakter (kodda sabit)' },
      { label: 'Görsel sayısı', value: 'Bir bildirimde en fazla 4 görsel (kodda sabit)' },
      { label: 'Görsel türü ve boyutu', value: 'PNG, JPG veya WEBP; her görsel en fazla 5 MB, bir gönderimde toplam en fazla 4 MB (kodda sabit)' },
      { label: 'Gönderim sınırı', value: 'Bir personel 10 dakikada en fazla 40 kontrol gönderebilir (kodda sabit)' },
      { label: 'Kimler görür', value: 'Yalnızca ana yönetici. Personel kendi yanıtının durumunu görür, başka personelin yanıtını göremez. Görseller yükleyen personel dahil yalnızca ana yöneticiye açılır.' },
    ],
    body: [
      'Personel hesaplarında menüdeki "Güncellemeler" sayacı artık okunmamış değil, kontrol edilmemiş duyuru sayısını gösterir. Kontrol bekleyen duyuru bulunduğu sürece panelin üst kısmında "kontrolünüzü bekliyor" uyarısı yer alır.',
      'Her duyurunun içinde, ayrıntıların altında "Kontrol zorunludur" kutusu bulunur. "Sorun yok" seçildiğinde kontrol kaydedilir. "Sorun bildir" seçildiğinde sorunun yazılacağı alan ve görsel ekleme düğmesi açılır. Gönderilen yanıt daha sonra "Bildirimi değiştir" ile güncellenebilir.',
      'Ana yönetici hesabında her duyurunun içinde "Personel kontrolleri" bölümü yer alır: sorun yok diyenler, sorun bildirenler (not ve görselleriyle) ve henüz kontrol etmeyenler ayrı ayrı listelenir. Üstteki "Sorun bildirilen" süzgeci yalnızca sorun bildirilmiş duyuruları gösterir.',
    ],
    steps: [
      'Ayarlar → Güncellemeler bölümünü açınız; "Kontrol bekleyen" süzgeci kendiliğinden seçili gelir.',
      'Bir duyurunun başlığına tıklayarak ayrıntıyı açınız ve anlatılan değişikliği panelde ya da sitede kendiniz deneyiniz.',
      'Sorun yoksa "Sorun yok" düğmesine basınız.',
      'Sorun varsa "Sorun bildir" düğmesine basınız, hangi ekranda ne yaptığınızı ve ne olduğunu yazınız, gerekirse ekran görüntüsü ekleyip "Sorunu ana yöneticiye gönder" düğmesine basınız.',
      'Ana yönetici: sorunları görmek için "Sorun bildirilen" süzgecini seçiniz ve duyuruyu açınız.',
    ],
    notes: [
      'Daha önce yayımlanmış duyurular da kontrol bekleyen listeye girer; her biri ayrı ayrı yanıtlanmalıdır.',
      'Pasif hale getirilen personel hesaplarının yanıtları listede gösterilmez.',
    ],
    where: { label: 'Ayarlar → Güncellemeler', href: '/panel?b=updates' },
  },
  {
    id: '2026-12-05-duyuru-ayrinti',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Panel · Güncellemeler',
    title: 'Duyurular kısa satırlar halinde listelenmekte, sayılar ve sınırlar ayrı tabloda gösterilmektedir',
    summary:
      'Duyuru listesi ekranda daha az yer kaplayacak şekilde tek satırlık başlıklara dönüştürülmüştür. Açılan duyuruda sınırlar, süreler ve tutarlar "Sayılar ve sınırlar" tablosunda, değiştirildikleri panel alanıyla birlikte yer almaktadır.',
    facts: [
      { label: 'Kapalı duyuru', value: 'Tek satır: tür, önem işareti, başlık, tarih' },
      { label: 'Okunmamış işareti', value: 'Satır başındaki altın nokta ve kalın başlık' },
      { label: 'Açık duyuru', value: 'Özet, Sayılar ve sınırlar, ayrıntı, adımlar, dikkat edilecekler, panel bağlantısı' },
    ],
    body: [
      'Daha önce her duyuru özetiyle birlikte büyük bir kart olarak gösterildiği için okunmamış duyurular sayfayı uzatmaktaydı. Duyurular artık kapalı gelir ve yalnızca başlıkları görünür; ayrıntı, başlığa tıklandığında aynı satırın altında açılır. Aynı anda yalnızca bir duyuru açık kalır.',
      'Oyun sınırları, süreler, tutarlar gibi kesin değer içeren duyurularda bu değerler ayrı bir tabloda verilir. Tabloda her değerin panelde hangi bölümden ve hangi alandan değiştirildiği, değiştirilemiyorsa bunun açıkça belirtildiği yazar.',
      '"Okunmamış" süzgecindeyken açtığınız duyuru, okuma sırasında listeden kaybolmaz; süzgeç değiştirildiğinde listeden çıkar.',
    ],
    where: { label: 'Ayarlar → Güncellemeler', href: '/panel?b=updates' },
  },
  {
    id: '2026-12-05-panel-guncellemeler',
    date: '2026-12-05',
    kind: 'yeni',
    area: 'Panel',
    title: 'Panel Güncellemeleri bölümü kullanıma açılmıştır',
    summary:
      'Siteye ve panele eklenen her yeni özellik, geliştirme, düzeltme ve kaldırılan işlev bundan sonra bu bölümde resmi duyuru olarak yayımlanacaktır.',
    body: [
      'Bu bölüm, ekibin yapılan değişikliklerden zamanında ve eksiksiz haberdar olması amacıyla oluşturulmuştur. Her duyuruda değişikliğin neyi kapsadığı, hangi ekranı etkilediği ve personelin yapması gereken bir işlem varsa bu işlemin adımları ayrıntılı biçimde yer alır.',
      'Okunmamış duyurular sol menüdeki "Güncellemeler" satırında sayı ile, panelin üst kısmında ise bilgilendirme şeridi ile gösterilir. Bir duyuruyu açtığınızda o duyuru hesabınız için okunmuş sayılır; okunma bilgisi her personel hesabı için ayrı tutulur.',
      'Güvenlik veya coin hareketlerini ilgilendiren duyurular "Önemli" işaretiyle ayrıca belirtilir. Bu duyuruların öncelikli olarak okunması rica olunur.',
    ],
    steps: [
      'Sol menüde "Ayarlar" grubunun altındaki "Güncellemeler" satırına tıklayın.',
      'Listede "Yeni" etiketi taşıyan duyuruları açarak içeriğini okuyun. Açılan duyuru okunmuş olarak işaretlenir.',
      'Dilerseniz üst kısımdaki süzgeçlerle yalnızca yeni özellikleri, geliştirmeleri, düzeltmeleri veya kaldırılan işlevleri listeleyebilirsiniz.',
      'Tüm duyuruları tek seferde okunmuş saymak için "Tümünü okundu say" düğmesini kullanabilirsiniz.',
    ],
    where: { label: 'Ayarlar → Güncellemeler', href: '/panel?b=updates' },
  },
  {
    id: '2026-12-05-bilardo-gunluk-sinir',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Oyunlar · Bilardo',
    title: "Bilardo bot maçlarına günlük kazanç sınırı getirilmiştir",
    summary:
      'Bir üyenin Bilardo bot maçlarından bir günde kazanabileceği net kâr en fazla 3.000 KC olarak sınırlandırılmıştır. Sınır, panelde Oyunlar → Bilardo kartı → "Bota karşı günlük kâr sınırı (KC)" alanından değiştirilir.',
    facts: [
      { label: 'Varsayılan günlük kâr sınırı', value: '3.000 KC (üye başına, yalnızca Bilardo bot maçları)' },
      { label: 'Panelden girilebilecek değer', value: '0 ile 10.000.000 KC arası, 100 KC adımlarla' },
      { label: 'Sınırın değiştirildiği yer', value: 'Oyunlar → Bilardo kartı → "Bota karşı günlük kâr sınırı (KC)"' },
      { label: 'Sıfırlanma zamanı', value: 'Her gün Türkiye saatiyle 00.00' },
      { label: 'Sınır dolduğunda', value: 'Galibiyette yalnızca bahis iade edilir, kâr ödenmez' },
      { label: 'Asgari galibiyet süresi', value: '40 saniye; daha kısa sürede biten galibiyet beraberlik sayılır ve bahis iade edilir (değiştirilemez)' },
      { label: 'Ortak sınır', value: 'Yok. Bilardo sınırı ayrı sayılır, Kafa Topu ve Kafa Basketbolu sınırına eklenmez' },
    ],
    body: [
      'Bilardo oyunu maç sonunda skor bildirmemekte, yalnızca maçın kazanıldığı veya kaybedildiği bilgisini iletmektedir. Bu bilgi üyenin tarayıcısından geldiği için sunucu tarafından skor üzerinden doğrulanamaz. Olası kötüye kullanımın etkisini sınırlamak amacıyla Bilardo bot maçları günlük kâr sınırına bağlanmıştır.',
      'Sınır, üyenin o gün Bilardo bot maçlarında elde ettiği net kârın (kazanılanlardan kaybedilen bahisler düşüldükten sonra kalan tutar) toplamı üzerinden hesaplanır. Örnek: Sınır 3.000 KC iken üye gün içinde 2.500 KC net kâr etmişse, bir sonraki galibiyetinde en fazla 500 KC kâr alır; o andan sonraki galibiyetlerde yalnızca bahsi iade edilir.',
      'Sınıra ulaşan üye oynamaya devam edebilir. Kaybedilen maçlarda bahis her zaman olduğu gibi düşülür; kayıplar net kârı azalttığı için üye gün içinde yeniden kâr alanı kazanabilir.',
      'Kampanya çarpanı işleyen maçlarda sınır, çarpan uygulandıktan sonraki kâr üzerinden uygulanır. Aynı anda gönderilen birden fazla sonuç sınırı aşamaz; sonuçlar sırayla işlenir.',
      'Sistem canlı ortamda sahte galibiyet bildirimiyle denenmiştir: maç başladıktan 6 saniye sonra gönderilen sahte galibiyet "Berabere, bahis iade edildi" olarak sonuçlanmıştır. 45 saniye sonra gönderilen sahte galibiyet ise kabul edilmiştir; Bilardo\'da süre kontrolü tek başına yeterli olmadığından asıl koruma bu günlük sınırdır.',
    ],
    steps: [
      'Sol menüde "Oyunlar" bölümünü açın.',
      'Oyun kartları arasında "Bilardo" kartını bulun.',
      'Kartta "Bota karşı günlük kâr sınırı (KC)" alanına yeni tutarı yazın. Sınırı tamamen kapatmak, yani bot maçında hiç kâr verilmemesini sağlamak için 0 yazın.',
      'Sayfanın altındaki "Kaydet" düğmesine basın. Değişiklik kaydedildiği anda geçerli olur ve panel kayıtlarına "Bilardo bota karşı günlük kâr sınırı eski → yeni KC" satırı olarak düşer.',
    ],
    notes: [
      'Oyuncuya karşı (üyeler arası) oynanan Bilardo masaları bu sınırdan etkilenmez.',
      'Sınırı yükseltmek kötüye kullanım riskini artırır; değişiklik yapmadan önce ana yöneticiye danışılması önerilir.',
      'Üye "kazandım ama coin gelmedi / sadece bahsim döndü" derse önce o gün Bilardo bot maçlarından ne kadar net kâr ettiğine bakınız; sınır dolmuşsa bu bir hata değildir.',
    ],
    where: { label: 'Oyunlar → Bilardo kartı', href: '/panel?b=games' },
    important: true,
  },
  {
    id: '2026-12-05-kafa-mac-dogrulama',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Oyunlar · Kafa Topu, Kafa Basketbolu',
    title: 'Kafa Topu ve Kafa Basketbolu bot maçlarının sonucu artık sunucu tarafından denetlenmektedir',
    summary:
      'Süresi dolmadan bildirilen galibiyetler ve olağan dışı skorlar beraberlik sayılmakta, bahis iade edilmektedir. İki oyunun toplamında üye başına günlük kâr sınırı 3.000 KC olup Oyunlar → Kafa Topu / Kafa Basketbolu kartından değiştirilir.',
    facts: [
      { label: 'Varsayılan günlük kâr sınırı', value: '3.000 KC (üye başına, Kafa Topu + Kafa Basketbolu bot maçlarının toplamı)' },
      { label: 'Panelden girilebilecek değer', value: '0 ile 10.000.000 KC arası, 100 KC adımlarla' },
      { label: 'Sınırın değiştirildiği yer', value: 'Oyunlar → Kafa Topu kartı veya Kafa Basketbolu kartı → "Bota karşı günlük kâr sınırı (KC)". Her iki kartta ayrı alan vardır; sınır, maçın oynandığı oyunun kartındaki değerdir' },
      { label: 'Sıfırlanma zamanı', value: 'Her gün Türkiye saatiyle 00.00' },
      { label: 'Asgari maç süresi', value: '55 saniye (maç 60 saniyedir). Daha erken bildirilen galibiyet beraberlik sayılır (değiştirilemez)' },
      { label: 'Kafa Topu skor sınırı', value: 'En fazla 15 gol ve en fazla 10 gol fark. Aşan skor beraberlik sayılır (değiştirilemez)' },
      { label: 'Kafa Basketbolu skor sınırı', value: 'En fazla 45 sayı ve en fazla 35 sayı fark. Aşan skor beraberlik sayılır (değiştirilemez)' },
      { label: 'Kural dışı sonuçta', value: 'Maç beraberlik olarak kapanır, bahis eksiksiz iade edilir, maç görevlerde sayılmaz' },
    ],
    body: [
      'Daha önce bu iki oyunda maç sonucu doğrudan üyenin tarayıcısından bildirilmekte ve sunucu tarafından ayrıca doğrulanmamaktaydı. Bu açık, bazı hesaplar tarafından haksız kazanç elde etmek için kullanılmıştır.',
      'Yapılan düzenleme ile maçın başladığı an sunucuya kaydedilmektedir. Maç süresi dolmadan (55 saniyeden önce) bildirilen galibiyetler ile oyunda gerçekçi olarak ulaşılamayacak skorlar galibiyet sayılmamakta; maç beraberlik olarak kapatılmakta ve üyenin bahsi iade edilmektedir.',
      'Ek olarak, bu iki oyunda bir üyenin bot maçlarından bir günde elde edebileceği net kâr sınırlandırılmıştır. Sınır iki oyunun toplamına uygulanır: Örneğin üye Kafa Topu\'nda 2.000 KC net kâr ettiyse, aynı gün Kafa Basketbolu\'nda en fazla 1.000 KC daha kâr edebilir. Sınır dolduktan sonraki galibiyetlerde yalnızca bahis iade edilir.',
      'Sistem canlı ortamda sahte galibiyet bildirimiyle denenmiş; her iki oyunda da sonuç "Berabere, bahis iade edildi" olarak sonuçlanmıştır.',
    ],
    steps: [
      'Sol menüde "Oyunlar" bölümünü açın.',
      'Oyun kartları arasında "Kafa Topu" ve "Kafa Basketbolu" kartlarını bulun.',
      'Her iki kartta "Bota karşı günlük kâr sınırı (KC)" alanına aynı tutarı yazmanız önerilir; böylece hangi oyunda oynanırsa oynansın aynı sınır geçerli olur. Bot maçında hiç kâr verilmemesi için 0 yazın.',
      'Sayfanın altındaki "Kaydet" düğmesine basın. Değişiklik anında geçerli olur ve panel kayıtlarına eski ve yeni değerle birlikte yazılır.',
    ],
    notes: [
      'Süre ve skor sınırları kodda sabittir, panelden değiştirilemez; panelden değiştirilebilen tek değer günlük kâr sınırıdır.',
      'Üyelerden "maçı kazandım ama berabere yazdı" şeklinde bir bildirim gelirse önce maçın 55 saniyeden önce bitip bitmediği, skorun yukarıdaki sınırları aşıp aşmadığı ve o günkü kâr sınırının dolup dolmadığı kontrol edilmelidir.',
      'Oyuncuya karşı (üyeler arası) masalar şimdilik yalnızca 0 KC bahisle açılabilmektedir.',
    ],
    where: { label: 'Oyunlar → Kafa Topu / Kafa Basketbolu kartı', href: '/panel?b=games' },
    important: true,
  },
  {
    id: '2026-12-05-kisa-galibiyet-iade',
    date: '2026-12-05',
    kind: 'duzeltme',
    area: 'Oyunlar · Bot maçları',
    title: 'Çok kısa süren bot galibiyetlerinde bahis artık kaybedilmemektedir',
    summary:
      'Asgari oyun süresinin altında biten galibiyetler önceden kayıp sayılıp bahis yakılırken, artık beraberlik sayılmakta ve bahis üyeye iade edilmektedir.',
    facts: [
      { label: 'Tavla', value: 'En az 60 saniye' },
      { label: 'Okey (bot masası)', value: 'En az 45 saniye' },
      { label: 'Bilardo', value: 'En az 40 saniye' },
      { label: 'Kafa Topu, Kafa Basketbolu', value: 'En az 50 saniye (ayrıca 55 saniyelik maç süresi kontrolü uygulanır)' },
      { label: 'Diğer bot oyunları', value: 'En az 30 saniye' },
      { label: 'Süre altında biten galibiyet', value: 'Beraberlik; bahis iade edilir, maç görevlerde sayılmaz' },
      { label: 'Panelden değiştirilebilir mi', value: 'Hayır, bu süreler kodda sabittir' },
    ],
    body: [
      'Bot maçlarında, belirlenen asgari süreden daha kısa sürede biten galibiyetler kötüye kullanımı önlemek amacıyla kabul edilmemektedir. Ancak önceki uygulamada bu maçlar kayıp olarak işleniyor ve üyenin bahsi geri verilmiyordu. Bu durum, hızlı oynayan üyelerin haksız yere coin kaybetmesine neden olmuştur.',
      'Düzeltme ile bu tür maçlar beraberlik olarak kaydedilmekte ve bahis eksiksiz iade edilmektedir. Bu maçlar oyun sayan görevlerde ve şartlarda sayılmaz.',
    ],
    notes: ['Bu konuda şikâyette bulunan bir üyenin 4 Aralık tarihli Okey eli incelenmiş ve kaybedilen bahis iade edilmiştir.'],
  },
  {
    id: '2026-12-05-uyeler-ayar-seridi',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Üyeler',
    title: 'Üyeler sayfasındaki ayar kutuları sadeleştirilmiştir',
    summary:
      '"Tüm üyeler" listesinin üzerinde geniş yer kaplayan üç ayar kutusu tek satırlık bir özet şeridine dönüştürülmüştür.',
    body: [
      'Yeni üyelik, Roller ve özel yetkiler ile Mail ayarları kutuları daha önce sayfanın büyük bölümünü kaplamakta ve üye listesine ulaşmak için uzun süre kaydırma gerektirmekteydi.',
      'Bu kutular artık listenin üzerinde tek satırlık bir şerit olarak yer almaktadır. Şeritte her ayarın güncel durumu özet olarak görünür. Bir ayarı değiştirmek için ilgili düğmeye tıklandığında ayar, sayfanın yanından açılan pencerede düzenlenebilir.',
    ],
    steps: [
      'Panelde "Üyeler" bölümünü açın.',
      'Liste üzerindeki şeritte değiştirmek istediğiniz ayarın düğmesine tıklayın.',
      'Yandan açılan pencerede değişikliği yapın ve kaydedin.',
      'Pencereyi kapattığınızda üye listesine kaldığınız yerden devam edebilirsiniz.',
    ],
    where: { label: 'Üyeler', href: '/panel?b=users' },
  },
  {
    id: '2026-12-05-mail-sablonlari',
    date: '2026-12-05',
    kind: 'yeni',
    area: 'Üyeler · Mail ayarları',
    title: 'Mail şablonları ve mail onayı ayarı panelden yönetilebilmektedir',
    summary:
      'Hesap onayı ve şifre sıfırlama e-postalarının metni panelden düzenlenebilir; mail onayının zorunlu olup olmayacağı panelden belirlenebilir.',
    facts: [
      { label: 'Ayarın yeri', value: 'Üyeler → üst şerit → "Mail ayarları"' },
      { label: 'Kullanılabilen etiketler', value: '{{ad}} kullanıcı adı, {{link}} bağlantı, {{sure}} geçerlilik süresi' },
      { label: 'Zorunlu etiket', value: '{{link}}; bulunmayan şablon kaydedilmez' },
      { label: 'Şifre sıfırlama bağlantısının süresi', value: '15 dakika' },
      { label: 'Gönderen adres', value: 'Alkanka <info@alkanka.online>' },
    ],
    body: [
      'Üyelere gönderilen hesap onayı ve şifre sıfırlama e-postaları artık Alkanka panelinden düzenlenebilmektedir. Şablon alanı boş bırakılırsa sistemin hazır şablonu kullanılır.',
      'Şablonlarda şu etiketler kullanılabilir: {{ad}} üyenin kullanıcı adını, {{link}} onay veya sıfırlama bağlantısını, {{sure}} bağlantının geçerlilik süresini gösterir. {{link}} etiketi bulunmayan bir şablon, üyenin bağlantıya ulaşamaması sonucunu doğuracağı için kaydedilmez.',
      '"Mail onayı zorunlu" ayarı kapalı olduğunda yeni üyeler e-posta onayı yapmadan giriş yapabilir ve onay e-postası gönderilmez.',
      'Üye kartına iki yeni işlem eklenmiştir: "Onaylı hesap yap / Onayı kaldır" ile üyenin e-posta onay durumu elle değiştirilebilir; "Şifre linki gönder" ile üyeye 15 dakika geçerli bir şifre sıfırlama bağlantısı e-posta ile iletilir.',
    ],
    steps: [
      'Panelde "Üyeler" bölümünü açın ve üst şeritteki "Mail ayarları" düğmesine tıklayın.',
      '"Mail onayı zorunlu" seçeneğinin durumunu belirleyin.',
      'Düzenlemek istediğiniz şablonun sekmesini seçin (Karşılama / hesap onayı veya Şifre sıfırlama).',
      'Konu ve içerik alanlarını düzenleyin; {{link}} etiketinin metinde yer aldığından emin olun.',
      'Sağdaki önizlemeden görünümü kontrol edip "Kaydet" düğmesine tıklayın.',
    ],
    notes: [
      'Bir üye şifresini unuttuğunu bildirdiğinde üye kartındaki "Şifre linki gönder" işlemi kullanılmalıdır. Personel hiçbir koşulda üyenin şifresini öğrenmemeli veya üye adına şifre belirlememelidir.',
    ],
    where: { label: 'Üyeler → Mail ayarları', href: '/panel?b=users' },
  },
  {
    id: '2026-12-05-mail-onay-sifre',
    date: '2026-12-05',
    kind: 'yeni',
    area: 'Site · Üyelik',
    title: 'Yeni hesaplarda e-posta onayı ve kullanıcı adıyla şifre sıfırlama başlatılmıştır',
    summary:
      'Bu tarihten sonra açılan hesaplar e-posta adreslerini onayladıktan sonra giriş yapabilir. Üyeler şifrelerini kullanıcı adlarını yazarak sıfırlayabilir.',
    body: [
      'Site, Alkanka adına (info@alkanka.online) e-posta gönderebilir hale getirilmiştir. 5 Aralık 2026 tarihinden itibaren açılan yeni hesaplara kayıt sırasında onay bağlantısı gönderilmekte, hesap bu bağlantıya tıklanarak onaylandıktan sonra girişe açılmaktadır.',
      'Bu tarihten önce açılmış hesaplar bu uygulamadan etkilenmez ve eskisi gibi giriş yapmaya devam eder.',
      '"Şifremi unuttum" ekranında artık e-posta adresi yerine kullanıcı adı istenmektedir. Kullanıcı adı yazıldığında, hesaba kayıtlı e-posta adresine şifre sıfırlama bağlantısı gönderilir. Güvenlik gereği, hesabın var olup olmadığından bağımsız olarak ekranda aynı mesaj gösterilir.',
    ],
    notes: [
      'Onay e-postasının ulaşmadığını bildiren üyelere öncelikle gereksiz (spam) klasörünü kontrol etmeleri önerilmelidir. Gerekirse üye kartından hesap elle onaylanabilir.',
    ],
  },
  {
    id: '2026-12-04-bot-sonuc-kurtarma',
    date: '2026-12-04',
    kind: 'duzeltme',
    area: 'Oyunlar · Blackjack, bot maçları',
    title: 'Yarıda kalan bot maçı sonuçları ve Blackjack krupiye kuralı düzeltilmiştir',
    summary:
      'Sonuç ekranında sekmesini kapatan üyelerin bot maçı sonucu artık kaybolmamaktadır. Blackjack masasında tüm oyuncular battığında krupiye kart çekmemektedir.',
    body: [
      'Bazı üyeler bot maçının sonuç ekranında sekmeyi kapattığı için maç sonucu sunucuya ulaşmamış ve ödeme yapılmamıştı. Artık oyun, düdük çaldığı anda skoru sunucuya not etmektedir. Not edilen ancak kapanmamış maçlar, üye oyun sayfasını tekrar açtığında veya yeni bir bot maçı başlattığında otomatik olarak sonuçlandırılır.',
      'Bağlantı sorunları nedeniyle sonuç gönderilemediğinde sistem gönderimi beş kez tekrar dener. Aynı sonucun birden fazla kez ödenmesi engellenmiştir.',
      'Blackjack masasında masadaki bütün oyuncular battığında krupiye artık kart çekmemekte, yalnızca kapalı kartını açmaktadır.',
    ],
    notes: ['Bu düzeltmeden önce sonuçlanmamış ve skoru kayıtlı olmayan eski maçlar otomatik olarak ödenmez.'],
  },
  {
    id: '2026-12-04-telegram-uye-arama',
    date: '2026-12-04',
    kind: 'yeni',
    area: 'Üyeler · Telegram',
    title: 'Üyeler Telegram hesabına göre aranabilmektedir',
    summary:
      'Üye listesine Telegram kullanıcı adı, t.me bağlantısı veya Telegram sayısal kimliği ile arama yapılabilen bir süzgeç eklenmiştir.',
    body: [
      'Telegram üzerinden destek talebinde bulunan bir üyenin sitedeki hesabını bulmak için artık üyenin Telegram bilgisi kullanılabilir. Süzgeç; @kullaniciadi biçimindeki Telegram adını, t.me/... bağlantısını ve sayısal Telegram kimliğini tanır.',
      'Ayrıca siteden Telegram grubuna giden mesajlar ve yorumlar artık yazan üyenin site adıyla ve aynı satırda "alkanka.com" ibaresiyle gösterilmektedir. Böylece mesajın siteden yazıldığı Telegram tarafında açıkça anlaşılır.',
    ],
    steps: [
      'Panelde "Üyeler" bölümünü açın.',
      'Süzgeçler arasındaki Telegram hesabı alanına üyenin Telegram kullanıcı adını, t.me bağlantısını veya sayısal kimliğini yazın.',
      'Liste, yalnızca bu Telegram hesabına bağlı üyeyi gösterecek şekilde süzülür.',
    ],
    where: { label: 'Üyeler', href: '/panel?b=users' },
  },
  {
    id: '2026-12-04-turnuva-duyurusu',
    date: '2026-12-04',
    kind: 'yeni',
    area: 'Turnuvalar · Telegram',
    title: 'Turnuvalar Telegram üzerinden duyurulabilmekte ve katılımcılara özel mesaj gönderilebilmektedir',
    summary:
      'Her turnuva için ana kanala, sohbet grubuna ve katılımcılara özel mesajla duyuru yapılabilir. Yeni açılan turnuvalar ana kanalda otomatik olarak duyurulur.',
    facts: [
      { label: 'Duyurunun yeri', value: 'Turnuvalar → turnuva kartı → "Telegram\'da duyur"' },
      { label: 'Duyuru türleri', value: 'Turnuva açıldı, Kayıtlar kapanıyor, Turnuva başladı' },
      { label: 'Tekrar gönderim engeli', value: 'Aynı duyuru 2 dakika içinde ikinci kez gönderilmez' },
      { label: 'Otomatik "Yeni turnuva" postu', value: 'Ana kanal ve sohbet grubu; formun son adımındaki "Açılınca ana kanalda duyur" ile kapatılır (varsayılan açık)' },
      { label: 'Kayıt şartı', value: 'Üyenin Telegram hesabı siteye bağlı olmalı' },
    ],
    body: [
      'Panelde her turnuva kartında "Telegram\'da duyur" bölümü bulunmaktadır. Buradan "Turnuva açıldı", "Kayıtlar kapanıyor" ve "Turnuva başladı" duyuruları ana kanala, sohbet grubuna ve dilenirse turnuvaya katılan üyelere özel mesaj olarak gönderilebilir. Aynı duyurunun art arda gönderilmesini önlemek için iki dakika içinde aynı duyuru tekrar gönderilmez.',
      'Yeni bir turnuva kaydedildiğinde ana kanala ve sohbet grubuna otomatik "Yeni turnuva" postu gönderilir. Turnuva formunun son adımındaki "Açılınca ana kanalda duyur" seçeneği ile bu otomatik gönderim kapatılabilir.',
      'Duyuruya görsel, video veya buton eklemek isteniyorsa "Görsel, video, buton ekleyip düzenle" seçeneği duyuruyu Post Merkezi\'nde taslak olarak açar.',
      'Tur başladığında maçı hazır olan oyunculara "Masana git" ve "Turnuvayı aç" düğmeli özel mesaj otomatik olarak gönderilir.',
      'Turnuvaya kayıt olabilmek için üyenin Telegram hesabını siteye bağlamış olması gerekmektedir. Bağlı olmayan üyelere kayıt ekranında Telegram bağlama düğmesi gösterilir.',
    ],
    steps: [
      'Panelde "Turnuvalar" bölümünü açın ve ilgili turnuvanın kartını bulun.',
      '"Telegram\'da duyur" bölümünde göndermek istediğiniz duyuru türünü seçin.',
      'Duyurunun gideceği yerleri (ana kanal, sohbet grubu, katılımcılara özel mesaj) işaretleyin.',
      'Görsel veya buton eklemek istiyorsanız "Görsel, video, buton ekleyip düzenle" seçeneği ile Post Merkezi\'ne geçin ve gönderimi oradan yapın.',
      'Duyuruyu gönderin ve Telegram kanalında görünümünü kontrol edin.',
    ],
    notes: ['Katılımcılara özel mesaj yalnızca Telegram hesabını bağlamış ve botu engellememiş üyelere ulaşır.'],
    where: { label: 'Turnuvalar', href: '/panel?b=tournaments' },
  },
  {
    id: '2026-12-04-telegram-butonlar',
    date: '2026-12-04',
    kind: 'yeni',
    area: 'Telegram · Botlar',
    title: 'Telegram butonlarının rengi, emojisi ve dizilimi panelden ayarlanabilmektedir',
    summary:
      'Postlardaki ve botların kendi mesajlarındaki butonlara renk, premium emoji ve yan yana dizilim verilebilir. Destek botunun açılış menüsü panelden düzenlenebilir.',
    body: [
      'Post ve DM duyurusu hazırlarken eklenen her butona renk ve premium emoji atanabilir, butonlar aynı satıra yan yana yerleştirilebilir veya sıraları değiştirilebilir. Yapılan düzenleme önizleme alanında anlık olarak görüntülenir.',
      'Botların otomatik olarak gönderdiği mesajlardaki butonlar (örneğin turnuva ve karşılama mesajları) "Botlar → Bot butonları" ekranından düzenlenebilir.',
      'Destek botunda /start komutundan sonra açılan menü (sorular, genel buton, sponsor ve konu butonlarının rengi, bir satırdaki buton sayısı) "Botlar → Destek menüsü" ekranından yönetilebilir.',
      'Telegram süslü bir butonu kabul etmezse mesaj, gönderimin aksamaması için otomatik olarak sade butonla yeniden gönderilir.',
    ],
    steps: [
      'Panelde "Telegram botları" bölümünü açın.',
      'Botların kendi butonları için "Botlar → Bot butonları", destek menüsü için "Botlar → Destek menüsü" ekranına geçin.',
      'Düzenlemek istediğiniz butonun metnini, rengini ve emojisini belirleyin; gerekirse "yanına koy" seçeneğiyle bir önceki butonun yanına alın.',
      'Önizlemeyi kontrol edip kaydedin.',
    ],
    where: { label: 'Telegram botları → Botlar', href: '/panel?b=telegram' },
  },
  {
    id: '2026-12-04-turnuva-semasi',
    date: '2026-12-04',
    kind: 'gelistirme',
    area: 'Site · Turnuvalar',
    title: 'Turnuva şeması yeniden tasarlanmıştır',
    summary:
      'Uzun ve kaydırması zor olan turnuva şeması; tur seçici, arama, "Benim maçlarım" süzgeci ve sayfalı maç listesi ile sadeleştirilmiştir.',
    body: [
      'Turnuva şemasında her maç artık tek satırda gösterilmektedir. Üyeler tur seçici ile istedikleri tura geçebilir, oyuncu adıyla arama yapabilir veya yalnızca kendi maçlarını listeleyebilir.',
      'Oynanmakta olan maçlarda "İzle" düğmesi bulunur ve doğrudan masaya götürür.',
      'Turnuvalar sayfasında turnuva kartları kapalı olarak gelir; üye ilgilendiği turnuvayı açarak ayrıntılarına ulaşır. Böylece sayfa kısa ve okunaklı kalır.',
      'Her turnuvanın kendine ait bir bağlantısı bulunmaktadır (/turnuvalar/turnuva-no). Bu bağlantı Telegram duyurularında ve paylaşımlarda kullanılabilir.',
    ],
  },
  {
    id: '2026-12-04-101-gosterge',
    date: '2026-12-04',
    kind: 'yeni',
    area: 'Oyunlar · 101 Okey',
    title: "101 Okey'e gösterge ve işleme kuralı seçenekleri eklenmiştir",
    summary:
      'Masa kurulurken gösterge (−101) ve "Açtığın turda işleme yok" kuralları seçilebilir.',
    body: [
      'Gösterge kuralı seçildiğinde, elinde gösterge taşı bulunan oyuncu bunu göstererek −101 puan kazanır. Gösterge bir elde yalnızca bir kez gösterilebilir.',
      '"Açtığın turda işleme yok" kuralı seçildiğinde, elini açan oyuncu aynı turda masadaki perlere taş işleyemez.',
      'Seçilen kurallar sunucu tarafından da korunmakta, masa açıldıktan sonra değiştirilememektedir.',
    ],
  },
  {
    id: '2026-12-03-gorsel-boyutlari',
    date: '2026-12-03',
    kind: 'gelistirme',
    area: 'Panel · Görsel alanları',
    title: 'Paneldeki tüm görsel alanlarında önerilen boyut gösterilmektedir',
    summary:
      'Görsel yüklenen her alanın altında önerilen ölçü yazmakta; yüklenen görsel küçük veya oranı farklıysa uyarı verilmektedir.',
    body: [
      'Sponsor logoları, kampanya ve etkinlik görselleri, market ürünleri, slaytlar, oyun kapakları, paylaşım görseli, site turu ve rehber kapakları dahil paneldeki tüm görsel alanlarında önerilen ölçü belirtilmektedir.',
      'Yüklenen görsel önerilen ölçüden küçükse veya en-boy oranı farklıysa alanın altında uyarı çıkar. Uyarı kaydı engellemez; ancak görselin sitede kesilmemesi ve bulanık görünmemesi için önerilen ölçüye uyulması tavsiye edilir.',
    ],
    steps: [
      'Görsel yükleyeceğiniz alanın altındaki önerilen ölçüyü kontrol edin.',
      'Görseli bu ölçüde ve oranda hazırlayıp yükleyin.',
      'Uyarı çıkarsa görseli yeniden boyutlandırarak tekrar yükleyin.',
    ],
  },
  {
    id: '2026-12-03-bot-sinirlari-kaldirildi',
    date: '2026-12-03',
    kind: 'kaldirildi',
    area: 'Oyunlar · Bot maçları',
    title: 'Bot maçlarındaki günlük 1.500 KC ve 15 galibiyet sınırı kaldırılmıştır',
    summary:
      'Bot maçlarında genel olarak uygulanan günlük kazanç ve galibiyet sınırı kaldırılmış, buna karşılık botların oyun gücü artırılmıştır.',
    facts: [
      { label: 'Kaldırılan sınır', value: 'Bütün bot maçlarında günlük 1.500 KC kazanç ve 15 galibiyet' },
      { label: 'Şu an sınırı olmayan bot oyunları', value: 'Tavla, Okey (bot masası) ve diğer bot oyunları' },
      { label: 'Şu an sınırı olan bot oyunları', value: 'Kafa Topu + Kafa Basketbolu (toplam günlük 3.000 KC) ve Bilardo (ayrı, günlük 3.000 KC). Değiştirilen yer: Oyunlar → oyun kartı → "Bota karşı günlük kâr sınırı (KC)"' },
      { label: 'Bot zorluğu', value: 'Bilardo ve Kafa Topu varsayılan "Zor"; Tavla botu daha az rastgele hamle yapar' },
    ],
    body: [
      'Bot maçlarında daha önce bütün oyunlar için geçerli olan günlük 1.500 KC kazanç ve 15 galibiyet sınırı kaldırılmıştır.',
      'Bu değişiklikle birlikte botlar zorlaştırılmıştır: Tavla botu daha az rastgele hamle yapmakta, Bilardo ve Kafa Topu botları varsayılan olarak "Zor" seviyesinde oynamaktadır.',
      'Aynı güncellemeyle site sohbetine alıntılı cevap verme özelliği eklenmiş, Tavla zarı tek atışa indirilmiş, 101 Okey cezaları masada uyarı olarak gösterilmeye başlanmış ve yorum metinleri ile puanları panelden düzenlenebilir hale getirilmiştir.',
    ],
    notes: [
      'Sonucu tarayıcıdan bildirilen Kafa Topu, Kafa Basketbolu ve Bilardo oyunlarına 5 Aralık itibarıyla ayrı bir günlük bot kârı sınırı getirilmiştir. Ayrıntılar ilgili duyurularda yer almaktadır.',
    ],
  },
  {
    id: '2026-12-02-sponsor-turnuvalari',
    date: '2026-12-02',
    kind: 'yeni',
    area: 'Oyunlar · Turnuvalar',
    title: 'Ödülünü sponsorun nakit olarak ödediği sponsor turnuvaları açılabilmektedir',
    summary:
      'Turnuva oluşturulurken tür olarak "Alkanka (KC)" veya "Sponsor (₺ nakit)" seçilebilir. Sponsor turnuvalarında ödül coin olarak yüklenmez, sponsor tarafından ödenir.',
    body: [
      'Turnuva formuna tür seçimi eklenmiştir. "Alkanka" türünde ödüller eskisi gibi KC olarak üye hesabına yüklenir. "Sponsor" türünde ödüller Türk lirası cinsinden belirlenir ve ödemeyi ilgili sponsor yapar.',
      'Sponsor turnuvasında sponsor seçilir. İsteğe bağlı olarak katılım için o sponsora bağlı ve onaylanmış bir sponsor hesabı şartı konulabilir. Bu turnuvalara kayıt olan üyeden 18 yaş onayı alınır ve hesap şartı varsa kayıt sırasında kontrol edilir.',
      'Lig ve puan ligi turnuvalarında ödüller sıra aralığı olarak tanımlanabilir (örneğin 1., 2., 3., 4. ve 5.-8. sıra için kişi başı ödül).',
      'Sitede sponsor turnuvaları ayrı bir işaretle ve ₺ birimiyle gösterilir; Alkanka turnuvaları ile sponsor turnuvaları ayrı listelenir.',
    ],
    steps: [
      'Panelde Oyunlar bölümünden turnuva oluşturma formunu açın.',
      'Tür olarak "Sponsor" seçin ve listeden ödülü ödeyecek sponsoru belirleyin.',
      'Katılım için onaylı sponsor hesabı gerekiyorsa ilgili kutuyu işaretleyin.',
      'Ödül sıralarını ve tutarlarını ₺ cinsinden girin, turnuvayı kaydedin.',
      'Turnuva bittiğinde paneldeki nakit ödül listesinden kazananları kontrol edin; sponsor ödemeyi yaptıktan sonra her satırı "Ödendi" olarak işaretleyin.',
    ],
    notes: [
      'Sponsor turnuvalarında sistem hiçbir üyeye coin yüklemez. Ödemenin yapıldığını sponsorla teyit etmeden "Ödendi" işareti koymayınız.',
    ],
    important: true,
  },
  {
    id: '2026-12-02-turnuva-linkleri',
    date: '2026-12-02',
    kind: 'gelistirme',
    area: 'Oyunlar · Turnuvalar',
    title: 'Her turnuvanın ve her turnuva turunun kendi bağlantısı bulunmaktadır',
    summary:
      'Turnuvalar /turnuvalar/<numara> adresinden doğrudan açılabilmekte, şemadaki her tur ayrı bağlantıyla paylaşılabilmektedir.',
    body: [
      'Turnuva listesindeki kartın başlığına tıklandığında turnuvanın kendi sayfası açılır. Kartta bulunan "Linki kopyala" düğmesiyle bağlantı kopyalanabilir; telefonda bu düğme cihazın paylaşma menüsünü açar.',
      'Turnuva şemasında seçilen tur adres satırına yazılır. Bu bağlantıyı açan kişi şemayı doğrudan aynı turda görür.',
    ],
    notes: [
      'Telegram ve sosyal medya duyurularında turnuvanın genel liste adresi yerine kendi bağlantısının kullanılması önerilir.',
    ],
  },
  {
    id: '2026-12-02-turnuva-kayit-yogunluk',
    date: '2026-12-02',
    kind: 'gelistirme',
    area: 'Oyunlar · Turnuvalar',
    title: 'Kalabalık turnuva kayıtlarında sitenin yavaşlaması önlenmiştir',
    summary:
      'Aynı anda çok sayıda üyenin kayıt olduğu durumlarda kayıtlar sıraya alınmakta, site diğer işlemler için açık kalmaktadır.',
    facts: [
      { label: 'Aynı anda işlenen kayıt', value: 'Sunucu başına en fazla 3 bekleyen kayıt' },
      { label: 'Bir kaydın en uzun bekleme süresi', value: '8 saniye; aşılırsa üyeye "yoğunluk var" uyarısı gösterilir' },
      { label: 'Panelden değiştirilebilir mi', value: 'Hayır' },
    ],
    body: [
      'Turnuvaya kayıt isteği önce ön kontrolden geçirilir; ardından sınırlı sayıda istek aynı anda işlenir. Bu sayede yoğun kayıt anlarında veritabanı bağlantıları tükenmez.',
      'Çok yoğun anlarda bazı üyeler "Şu anda yoğunluk var, birkaç saniye sonra tekrar deneyin" uyarısı görebilir. Bu bir hata değildir; üyenin kısa süre sonra tekrar denemesi yeterlidir.',
    ],
  },
  {
    id: '2026-12-02-seo-oyun-rehberleri',
    date: '2026-12-02',
    kind: 'gelistirme',
    area: 'Site · SEO',
    title: 'Oyun sayfalarına "Nasıl oynanır?" bölümü eklenmiş, arama motoru ayarları iyileştirilmiştir',
    summary:
      'Her oyun sayfasında kurallar, ipuçları ve sık sorulan sorular yer almakta; site haritası ve sayfa bilgileri arama motorlarına uygun hale getirilmiştir.',
    body: [
      'Oyun sayfalarının altına kuralları, kazanma ipuçlarını ve sık sorulan soruları anlatan "Nasıl oynanır?" bölümü eklenmiştir. Bu bölüm arama motorlarına soru-cevap biçiminde bildirilmektedir.',
      'Eski /oyna/... adresleri oyunun asıl sayfasına bağlanmış, site haritası güncellenmiştir.',
      'SEO bölümündeki "Hazır yazılar" listesine yeni rehber yazısı taslakları eklenmiştir. Taslaklar düğmeye basılmadan sitede yayınlanmaz.',
    ],
    notes: [
      'Ana sayfa başlığı ve paylaşım başlığı panelde kayıtlı değerden okunur. Bu başlıkları değiştirmek için Panel → SEO bölümü kullanılmalıdır.',
    ],
  },
  {
    id: '2026-12-01-studyo-arka-plan',
    date: '2026-12-01',
    kind: 'gelistirme',
    area: 'Stüdyo',
    title: 'Stüdyo üretimleri sayfadan ayrılsanız da arka planda devam etmektedir',
    summary:
      'Görsel, sticker, hareketlendirme ve hareketli banner üretimleri artık sunucuda sürmekte; panelde başka bir bölüme geçmek üretimi iptal etmemektedir.',
    facts: [
      { label: 'Yarıda kalmış sayılma süresi', value: '15 dakika' },
      { label: 'Süren işlerin görüldüğü yer', value: 'Stüdyo ekranının üstündeki şerit; diğer bölümlerde küçük gösterge' },
    ],
    body: [
      'Daha önce üretim sırasında sayfa değiştirildiğinde iş yarıda kalıyordu. Artık üretim başlatıldıktan sonra sunucuda tamamlanır.',
      'Stüdyo ekranının üstünde süren işler şerit olarak gösterilir. Panelin diğer bölümlerinde ise küçük bir gösterge üretimin sürdüğünü bildirir; iş bitince sonuç Stüdyo listesinde görünür.',
      '15 dakikadan uzun süre sonuçlanmayan iş yarıda kalmış kabul edilir.',
    ],
  },
  {
    id: '2026-12-01-sticker-kalitesi',
    date: '2026-12-01',
    kind: 'duzeltme',
    area: 'Stüdyo · Sticker',
    title: 'Sticker üretiminde kalite artırılmış, model seçimi sticker için de açılmıştır',
    summary:
      'Stickerlar istenen konuya daha sadık, temiz ve saydam zeminli üretilmekte; sticker formunda da model seçilebilmektedir.',
    body: [
      'İstekte maskottan söz edilmediği halde stickerlara rastgele bir karakter eklenmesi sorunu giderilmiştir. İstekte "maskot" geçtiğinde seçili marka kitindeki maskot görseli otomatik kullanılır; kitte maskot görseli yoksa karakter uydurulmaz.',
      'Arka planı tam temizlenmemiş sonuçlar bir kez yeniden çizilir; yine temiz çıkmazsa kaydedilmez.',
      'Sticker formuna, diğer akışlarda bulunan model seçici eklenmiştir.',
      'GPT Image 2 modeliyle sticker üretiminde alınan "üretim başarısız" hatası giderilmiştir.',
    ],
    notes: [
      'Üretilen stickerlarda sürekli aynı karakter çıkıyorsa öncelikle seçili marka kitindeki maskot görselini kontrol ediniz.',
    ],
  },
  {
    id: '2026-12-01-gif-yilbasi',
    date: '2026-12-01',
    kind: 'yeni',
    area: 'Stüdyo · Hareketli banner',
    title: 'Hareketli bannerlara yılbaşı efektleri ve hazır yılbaşı temaları eklenmiştir',
    summary:
      'Kar, ışıklar, konfeti ve havai fişek efektleri ile tek tıkla uygulanan yılbaşı temaları kullanılabilmektedir.',
    body: [
      'Kar ve ışık efektleri filmin tamamında kesintisiz oynar. Konfeti ve havai fişek efektleri seçilen mesajda gösterilir.',
      'Formdaki "Yılbaşı temaları" alanından hazır bir tema seçildiğinde renkler ve efektler birlikte uygulanır.',
    ],
    steps: [
      'Stüdyo bölümünde "Hareketli banner" sekmesini açın.',
      '"Yılbaşı temaları" alanından bir tema seçin veya efektleri tek tek işaretleyin.',
      'Önizlemeyi kontrol edip üretimi başlatın.',
    ],
  },
  {
    id: '2026-12-01-sohbet-link-buton',
    date: '2026-12-01',
    kind: 'gelistirme',
    area: 'Site · Sohbet',
    title: 'Telegram gönderilerindeki bağlantılar ve butonlar site sohbetinde de görünmektedir',
    summary:
      'Gruptan gelen gönderilerdeki gizli bağlantılar ve link butonları site sohbetinde tıklanabilir şekilde gösterilmektedir.',
    body: [
      'Telegram grubunda paylaşılan bir gönderide yazıya gömülü bağlantı veya link butonu varsa, aynı gönderi site sohbetinde de bağlantı ve buton olarak gösterilir.',
      'Güvenlik için yalnızca http(s) ve tg:// bağlantıları tıklanabilir hale getirilir.',
      'Bu değişiklikten önce gelen eski mesajlar değişmez.',
    ],
  },
  {
    id: '2026-12-01-kanal-yorum-kaldirildi',
    date: '2026-12-01',
    kind: 'kaldirildi',
    area: 'Site · Sohbet',
    title: 'Site sohbetindeki duyuru ve kanal gönderilerinden "Yorum yap" bölümü kaldırılmıştır',
    summary:
      'Duyuru kanalı gönderilerinin altında artık yorum bölümü bulunmamakta, bunun yerine gönderinin kendi link butonları gösterilmektedir.',
    body: [
      'Kanal gönderilerinin altındaki yorum alanı kaldırılmıştır. Gönderide Telegram üzerinde bulunan link butonları sitede de aynı şekilde gösterilir.',
    ],
  },
  {
    id: '2026-12-01-uyelik-karti',
    date: '2026-12-01',
    kind: 'duzeltme',
    area: 'Üyeler · Yeni üyelik',
    title: 'Yeni üyelik kartı kayıtlı ayarı doğru göstermektedir',
    summary:
      'Süresiz açık üyelikte panel yenilendiğinde süre kutusunun ayar değişmiş gibi görünmesi sorunu giderilmiştir.',
    body: [
      'Üyelik süresiz açıkken panel yenilendiğinde kutuda "3 saat / 2 kayıt" görünüyor ve ayar geri dönmüş gibi algılanıyordu. Ayarın kendisi değişmiyordu; yalnızca görünüm hatalıydı.',
      'Kart artık kayıtlı ayarla açılmakta, düğme yazısı da basıldığında yapılacak işlemi açıkça belirtmektedir.',
    ],
  },
  {
    id: '2026-11-30-studyo-model-secimi',
    date: '2026-11-30',
    kind: 'yeni',
    area: 'Stüdyo',
    title: 'Stüdyoda görsel ve video üretimi için model seçilebilmektedir',
    summary:
      '8 görsel ve 8 video modeli arasından seçim yapılabilmekte, her modelin kendi ayarları ve tahmini maliyeti formda gösterilmektedir.',
    body: [
      'Görsel modelleri: Gemini 3.1 Flash Image, Gemini 3 Pro Image, GPT Image 2, FLUX 3, FLUX Kontext Max, Seedream 5.5, Recraft V4.1 Pro ve Grok Imagine.',
      'Video modelleri: Veo 3.1 Lite, Veo 3.1 Fast, Veo 3.1, Kling 3.0, Kling 2.6, MiniMax H3, Wan 3.0 ve Grok Imagine Video.',
      'Seçilen modele göre oran, boyut, kalite, stil, süre gibi ayarlar formda açılır. Modelin desteklemediği ayarlar gösterilmez.',
      'Model seçilmezse önceki varsayılan modeller kullanılmaya devam eder.',
    ],
    steps: [
      'Stüdyo bölümünde üretim formunu açın.',
      'Model seçiciden kullanmak istediğiniz modeli belirleyin.',
      'Açılan ayarları düzenleyin ve formda gösterilen tahmini maliyeti kontrol edin.',
      'Üretimi başlatın.',
    ],
    notes: [
      'Pahalı modeller aylık Stüdyo tavanını daha hızlı doldurur. Deneme amaçlı üretimlerde varsayılan modelin kullanılması önerilir.',
      'Sağlayıcı API anahtarı ekleme alanı yalnızca ana yöneticiye açıktır.',
    ],
  },
  {
    id: '2026-11-30-market-sponsor-logosu',
    date: '2026-11-30',
    kind: 'gelistirme',
    area: 'Market',
    title: 'Görseli olmayan sponsor ürünlerinde sponsor logosu gösterilmektedir',
    summary:
      'Ürün görseli boş bırakılan sponsor ürünlerinin detay penceresinde maskot yerine sponsorun kendi logosu yer almaktadır.',
    body: [
      'Panelden görsel eklenmiş ürünlerde değişiklik yoktur. Görsel alanı boş bırakılan sponsor ürünlerinde detay penceresi sponsor listesindeki logoyu kullanır.',
    ],
  },
  {
    id: '2026-11-30-site-tasarimi',
    date: '2026-11-30',
    kind: 'gelistirme',
    area: 'Site · Tasarım',
    title: 'Sitenin genel tasarımı yenilenmiştir',
    summary:
      'Menü, üst çubuk, sayfa başlıkları, kartlar ve ana sayfa slaytları sadeleştirilmiş; oyun masalarının içi ve işleyişi değişmemiştir.',
    body: [
      'Yan menü, üst çubuk, Telegram şeridi, sayfa başlıkları, alt menü ve üye duvarı yeni ortak tasarımla güncellenmiştir.',
      'Ana sayfadaki altı slaytın görselleri Jako\'lu yeni sahnelerle değiştirilmiştir. Dosya adları aynı kaldığı için panelde kayıtlı slaytlar etkilenmemiştir.',
      'Telefonda rozetler ve sıralamadaki "Ayın ödülleri" bölümleri yana kaymak yerine alt alta gösterilmektedir.',
    ],
    notes: [
      'Tarayıcı eski slayt görselini önbellekten gösterebilir. Eski görsel görünüyorsa sayfayı tam yenileyiniz.',
    ],
  },
]

/** Ids that are not in `read`, newest first. */
export function unreadIds(read: Iterable<string>): string[] {
  const seen = new Set(read)
  return PANEL_UPDATES.filter((u) => !seen.has(u.id)).map((u) => u.id)
}
