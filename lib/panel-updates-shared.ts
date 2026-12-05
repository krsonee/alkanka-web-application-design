/**
 * Panel announcements for staff: every update, improvement, fix and removal shipped to the site or
 * the panel. New entries go to the TOP of `PANEL_UPDATES` with a unique, never-reused `id`; the id is
 * what marks an entry read for each staff account, so changing it makes the entry unread again.
 */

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
      'Bilardo bot maçlarında bir üyenin bir günde elde edebileceği net kazanç, Kafa Topu ve Kafa Basketbolu ile aynı şekilde sınırlandırılmıştır.',
    body: [
      'Bilardo oyunu maç sonunda skor bildirmemekte, yalnızca kazanıldığı veya kaybedildiği bilgisini iletmektedir. Bu nedenle sonucun sunucu tarafından skor üzerinden doğrulanması mümkün değildir. Olası kötüye kullanımın etkisini sınırlamak amacıyla Bilardo bot maçları günlük bot kârı sınırına bağlanmıştır.',
      'Varsayılan sınır günlük 3.000 KC net kazançtır. Sınıra ulaşan üye o gün bot maçı oynamaya devam edebilir; ancak sınırın üzerindeki galibiyetler için ödeme yapılmaz. Sınır her gün Türkiye saatiyle gece yarısı sıfırlanır.',
    ],
    steps: [
      'Panelde "Oyunlar" bölümünü açın.',
      'Bilardo oyun kartını bulun.',
      'Günlük bot kârı sınırı alanına istediğiniz tutarı girin ve kaydedin.',
    ],
    notes: [
      'Oyuncuya karşı oynanan Bilardo masaları bu sınırdan etkilenmez.',
      'Sınırı yükseltmek kötüye kullanım riskini de artırır; değişiklik yapmadan önce ana yöneticiye danışılması önerilir.',
    ],
    where: { label: 'Oyunlar', href: '/panel?b=games' },
    important: true,
  },
  {
    id: '2026-12-05-kafa-mac-dogrulama',
    date: '2026-12-05',
    kind: 'gelistirme',
    area: 'Oyunlar · Kafa Topu, Kafa Basketbolu',
    title: 'Kafa Topu ve Kafa Basketbolu bot maçlarının sonucu artık sunucu tarafından denetlenmektedir',
    summary:
      'Süresi dolmadan bildirilen galibiyetler ve olağan dışı skorlar kazanç olarak kabul edilmemekte, bahis iade edilerek beraberlik sayılmaktadır.',
    body: [
      'Daha önce bu iki oyunda maç sonucu doğrudan üyenin tarayıcısından bildirilmekte ve sunucu tarafından ayrıca doğrulanmamaktaydı. Bu açık, bazı hesaplar tarafından haksız kazanç elde etmek için kullanılmıştır.',
      'Yapılan düzenleme ile maçın başladığı an sunucuya kaydedilmektedir. Maç süresi (55 saniye) dolmadan bildirilen galibiyetler ile oyunda gerçekçi olarak ulaşılamayacak skorlar galibiyet sayılmamakta; maç beraberlik olarak kapatılmakta ve üyenin bahsi iade edilmektedir.',
      'Ek olarak, bu iki oyunda bir üyenin bot maçlarından bir günde elde edebileceği net kazanç sınırlandırılmıştır. Varsayılan sınır günlük 3.000 KC olup oyun kartından değiştirilebilir.',
      'Sistem canlı ortamda sahte galibiyet bildirimi ile denenmiş; her iki oyunda da sonuç "Berabere, bahis iade edildi" olarak sonuçlanmıştır.',
    ],
    steps: [
      'Panelde "Oyunlar" bölümünü açın.',
      'Kafa Topu veya Kafa Basketbolu kartında günlük bot kârı sınırı alanını kontrol edin.',
      'Gerekirse tutarı değiştirip kaydedin.',
    ],
    notes: [
      'Üyelerden "maçı kazandım ama berabere yazdı" şeklinde bir bildirim gelirse, maçın erken bitip bitmediği ve günlük sınırın dolup dolmadığı kontrol edilmelidir.',
    ],
    where: { label: 'Oyunlar', href: '/panel?b=games' },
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
