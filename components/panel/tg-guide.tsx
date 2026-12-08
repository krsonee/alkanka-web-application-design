import { FeatureGuide, guideCode as code, type GuideStep } from '@/components/panel/feature-guide'
import type { TelegramAccess } from '@/lib/panel-modules'
import { TG_GUIDE_URL as GUIDE_URL } from '@/lib/tg-hub-shared'

const ol = 'flex list-decimal flex-col gap-1.5 pl-5'
const ul = 'flex list-disc flex-col gap-1.5 pl-5'
const link = 'font-semibold text-primary underline underline-offset-2'

const LAYOUT: GuideStep = {
  title: 'Ekran nasıl düzenli, ışıklar ne demek?',
  body: (
    <ul className={ul}>
      <li>
        Üstteki düğmeler gruplardır: <b>Postlar</b> (yaz ve gönder), <b>Botlar</b> (bütün botlar; her botun ayarı, kaynağı, kuralı ve kaydı kendi sayfasında),{' '}
        <b>Kanallar &amp; kaynaklar</b> (kanal adresleri, davet linkleri, botların okuduğu bütün kaynakların listesi), <b>Koruma &amp; destek</b> (Telegram Merkezi, Destek menüsü) ve{' '}
        <b>Durum</b>. Birine basınca altında o grubun sekmeleri açılır. Sadece iznin olan
        grupları görürsün.
      </li>
      <li>
        Sekmenin yanındaki ışık: <b>yeşil</b> çalışıyor, <b>kırmızı</b> açık ama hata var, <b>gri</b> kapalı ya da kurulmadı. Gri hata değildir; kullanmadığın bölüm gri kalır.
      </li>
      <li>Yeni gelen her koruma ve özellik kapalı başlar. Sen açıp kaydetmeden hiçbiri çalışmaz.</li>
      <li>
        Zamanlı işler dakikası dakikasına çalışmaz: sitede dakikalık zamanlayıcı yok. Zamanlı post ya da duyuru, saat geldikten sonraki ilk site ziyaretinde ya da bota gelen ilk Telegram
        bildiriminde çıkar; genelde birkaç dakika gecikir.
      </li>
      <li>Telegram kuralı: bot 48 saatten eski bir mesajı silemez, ama düzenleyebilir.</li>
    </ul>
  ),
}

const POST_STEPS: GuideStep[] = [
  {
    title: 'Post hazırla ve gönder',
    body: (
      <ol className={ol}>
        <li>
          <b>Postlar → Yeni post</b>. Yazıyı yaz; biçim vermek için yazıyı seçip üstteki düğmelere bas. Yanda Telegram’da nasıl görüneceğini görürsün.
        </li>
        <li>
          Emoji için gülen yüz düğmesine bas. <b>Premium paket ekle</b>’ye paketin linkini (<span className={code}>t.me/addemoji/…</span>) bir kez yapıştır; paket
          sonra her postta seçilir. Premium emojiyi her bot gönderemez (kuralı Telegram koyar): hak yoksa post bozulmaz, emojinin normal hali gider ve gönderim
          sonucunda yazar. Emin olmak için <b>Önce bana gönder</b>’i kullan.
        </li>
        <li>İstersen medya ekle (en çok 10; fotoğraf 10 MB, video, GIF ve dosya 49 MB). Birden çok fotoğraf ya da video albüm olarak gider; albüme buton konmaz.</li>
        <li>
          <b>Nereye gidecek</b> kartında botu ve hedef kanal ya da grupları seç. Listede olmayan sohbeti <span className={code}>@adı</span> ya da <span className={code}>-100…</span> ID’siyle
          oradan eklersin.
        </li>
        <li>
          <b>Seçenekler</b>: sessiz gönder, iletmeyi kapat, sabitle, belli süre sonra sabitten kaldır, kendiliğinden sil (en çok 47 saat), link önizlemesi, sponsor imzası.
        </li>
        <li>
          Göndermeden önce <b>Gönder</b> kartındaki deneme sohbetine at ve Telegram’da kontrol et. Sonra <b>Şimdi</b> ya da <b>İleri bir zamanda</b> ile gönder.
        </li>
      </ol>
    ),
  },
  {
    title: 'Buton türleri',
    body: (
      <ul className={ul}>
        <li>
          <b>Link</b>: adres açar. “Tıklamayı say” açıksa kaç kişinin bastığı Gönderilenler’de yazar. Telegram linklerinde (<span className={code}>t.me</span>) kapat, yoksa link tarayıcıda
          açılır.
        </li>
        <li>
          <b>Açılır yazı</b>: basınca ekranda pencere açılır (kod, kural). <b>Kodu kopyala</b>: kod kişinin panosuna kopyalanır.
        </li>
        <li>
          <b>Üyeye özel</b>: basan kişi kanala üyeyse içerik, değilse “önce katıl” yazısı çıkar.
        </li>
        <li>
          <b>Oy</b>: butonun üstünde oy sayısı görünür, kişi başı tek oy. <b>Çekilişe katıl</b>: katılan sayısı görünür, kazananı sonra seçersin.
        </li>
        <li>
          <b>Bota git</b>: seçtiğin botla özel sohbet açar; üyeyi Destek ya da Sohbet botuna yönlendirmek için.
        </li>
        <li>
          <b>Süsleme</b>: her butonda renk (Varsayılan, Mavi, Yeşil, Kırmızı), yazının önüne premium emoji kimliği, <b>Yanına koy</b> (aynı satıra al) ve yukarı/aşağı
          taşıma var. Altındaki önizleme postun Telegram’da nasıl görüneceğini gösterir. Telegram rengi ya da emojiyi kabul etmezse post sade butonla yine gider.
        </li>
        <li>
          <b>Botlar → Bot butonları</b>: botların kendi attığı butonlar (Oyuna katıl, Ben insanım, Yeni şifre belirle, SSS’deki Evet/Hayır, destek talebindeki Üstlen/Çözüldü/Reddet, turnuva duyurusu ve DM'deki Turnuvaya katıl/Turnuvayı aç/Masana git)
          burada yazı, renk ve emojiyle değişir. Boş bırakılan kendi yazısıyla kalır; butonun işi değişmez.
        </li>
        <li>
          <b>/start butonları</b>: karşılama mesajının butonlarına da renk, emoji ve yan yana dizme eklenir. <b>Koruma &amp; destek → Destek menüsü</b>: destek botunun /start sonrası iki sorusu,
          “Genel” butonu, sponsor ve konu butonlarının rengi ve bir satırda kaç buton olacağı (1-3) buradan ayarlanır.
        </li>
        <li>
          Açılır yazı, Üyeye özel, Oy ve Çekiliş; postu atan bot Telegram bildirimlerini dinliyorsa çalışır. Dinlemiyorsa formda kırmızı uyarı ve <b>Dinlemeyi aç</b> düğmesi çıkar.
        </li>
      </ul>
    ),
  },
  {
    title: 'Zamanla, taslak ve şablon kullan',
    body: (
      <ul className={ul}>
        <li>
          <b>İleri bir zamanda</b>’yı seç, tarih ve saati gir (Türkiye saati). Tekrar: bir kez, her gün ya da her hafta.
        </li>
        <li>
          <b>Saatinde çıkamazsa ne kadar geç gidebilir</b> sınırını seç. Gecikme sınırı aşarsa post gönderilmez ve “Kaçırıldı” yazar. Gece çıkacak postta “ne kadar geç olursa olsun gönder”i
          seç.
        </li>
        <li>
          <b>Zamanlı postlar</b> sekmesinde takvimi görür; postu şimdi gönderir, zamanını değiştirir, taslağa alır ya da silersin. <b>Düzenle</b> düzenleme ekranını
          postun hemen altında açar (başka sayfaya gitmez): yazıyı, görseli, butonları, hedefleri ve saati değiştirip yeniden zamanlarsın; yeni bir zamanlı post oluşmaz, eskisi güncellenir.
        </li>
        <li>
          <b>Taslak</b> yarım kalan postu saklar, gönderilince listeden çıkar. <b>Şablon</b> her kullanımda yerinde kalır.
        </li>
        <li>
          Şablonda <span className={code}>{'{sponsor}'}</span>, <span className={code}>{'{kod}'}</span> ve <span className={code}>{'{link}'}</span> yazdığın yerler, şablonu her açışında
          sorulur.
        </li>
      </ul>
    ),
  },
  {
    title: 'Gönderilen postu düzenle, çekiliş yap',
    body: (
      <ul className={ul}>
        <li>
          <b>Gönderilenler</b>’de panelden, otomasyonlardan ve telefondan (“Panel dışı”) atılan postlar durur. Altında buton tıklamaları, oylar ve çekiliş katılımı yazar.
        </li>
        <li>
          <b>Düzenle</b> yazıyı ve butonları Telegram’daki tüm kopyalarda değiştirir. <b>Başka hedefe ya da tekrar gönder</b> aynı postu başka sohbete atar.
        </li>
        <li>
          Her sohbet satırında <b>Sabitle</b> ve ilk 48 saat içinde <b>Telegram’dan sil</b> var.
        </li>
        <li>
          Çekiliş: postun altındaki kutuda “Kaç kazanan” yaz → <b>Kazanan seç</b>. Ulaşılamazsa <b>Yedek kazanan seç</b>. Sonuç Telegram’a ancak <b>Kazananları duyur</b>’a basınca yazılır.
        </li>
        <li>Oy ya da çekiliş butonunu silersen sayıları da görünmez olur; yazısını değiştirmek sayıları etkilemez.</li>
      </ul>
    ),
  },
  {
    title: 'Telefondan atılan posta imza ve buton ekle',
    body: (
      <ul className={ul}>
        <li>
          <b>Elle atılan postlar</b> sekmesinde kanal için bir kural kur: imza yazısı, sponsor imzası ve her posta eklenecek butonlar.
        </li>
        <li>Kural, post atıldıktan yaklaşık yarım dakika sonra uygulanır. Bir kanal için tek kural olur.</li>
        <li>Sadece kanallarda çalışır. Bot kanalda yönetici olmalı, “Mesajları düzenle” yetkisi açık olmalı ve bot bildirimleri dinliyor olmalı.</li>
        <li>Albüm postlara sadece imza eklenir; Telegram albüme buton koydurmaz.</li>
      </ul>
    ),
  },
  {
    title: 'Üyelere özelden duyuru at (DM duyuru)',
    body: (
      <ul className={ul}>
        <li>Duyuru, Telegram hesabını siteye bağlamış üyelere Canlı Sohbet botundan özel mesaj olarak gider.</li>
        <li>
          <b>Hazır taslak</b>: ekranın üstünden turnuva, kampanya, bonus, market ürünü ya da sponsor seç; yazı, görsel ve buton kendiliğinden dolar. Turnuva, market ve kampanya kayıtlarındaki <b>Üyelere DM bildirimi hazırla</b> düğmesi de buraya o kaydın taslağıyla getirir. Yeni turnuva kaydederken son adımdaki kutuyu işaretlersen de buraya gelirsin. Taslak hiçbir zaman kendiliğinden gitmez.
        </li>
        <li>Yazıda kalın, eğik, altı çizili, üstü çizili, kod ve link; emoji ve premium emoji eklenir. Görsel, video ya da GIF koyabilirsin. Butonlar renkli olabilir, emoji alabilir, yan yana dizilebilir. Yandaki önizleme Telegram&apos;daki halini gösterir.</li>
        <li>
          <b>Kime gitsin</b>: herkes, yeni bağlananlar, grupta yazanlar, sitede aktif olanlar ya da 30 gündür uzak kalanlar. Her kitlenin yanında kişi sayısı yazar.
        </li>
        <li>
          Önce <b>Önce bana gönder</b> ile kendine at, sonra gönder ya da ileri bir saate zamanla.
        </li>
        <li>Sonuç kartında ulaşan, botu engellemiş ve başarısız sayıları yazar. Süren gönderimi durdurabilirsin; o ana kadar gidenler geri alınamaz.</li>
        <li>Haftada 1-2 duyurudan fazlası şikâyete ve botun engellenmesine yol açar.</li>
      </ul>
    ),
  },
]

const MOD_STEPS: GuideStep[] = [
  {
    title: 'Bir şey çalışmıyor mu? Önce Durum ekranı',
    body: (
      <ul className={ul}>
        <li>
          <b>Durum → Durum</b>: hatalı her bölüm nedeniyle listelenir; <b>Bölümü aç</b> doğrudan oraya götürür.
        </li>
        <li>
          <b>Botlar</b> listesinde her botun hangi işi yaptığı ve bildirimlerin siteye ulaşıp ulaşmadığı, <b>Gruplar ve kanallar</b> listesinde botun yönetici olup olmadığı ve eksik
          yetkiler yazar.
        </li>
        <li>
          <b>Yeniden kontrol et</b> Telegram’a yeniden sorar. <b>Kontrol et ve onar</b> bozuk bağlantıları düzeltir (kurulum izni ister).
        </li>
      </ul>
    ),
  },
  {
    title: 'Kayıtlar ve üye kartı',
    body: (
      <ul className={ul}>
        <li>
          <b>Telegram Merkezi → Kayıtlar</b>: Bekçi’nin ve panelin yaptığı her işlem. İşlem türü, grup, kişi ve tarihe göre ara; <b>CSV indir</b> ile dışarı al.
        </li>
        <li>
          <b>Geri al</b> uyarıyı siler, susturmayı ya da banı kaldırır ve düşen güven puanını geri verir. Silinen mesaj geri gelmez.
        </li>
        <li>Bir kişinin adına basınca üye kartı açılır: güven puanı, uyarılar, mesaj sayısı, bağlı site hesabı ve geçmişi.</li>
        <li>Karttan: güvenilir yap, 24 saat sustur, susturmayı kaldır, uyarıları sıfırla, son 48 saatteki mesajlarını sil, tüm gruplardan banla.</li>
        <li>
          Gizli güven puanı 50 ile başlar; 30’un altındaki biri yabancı link atarsa doğrudan banlanır. Tüm gruplardan yasağı sadece ana yönetici kaldırabilir.
        </li>
      </ul>
    ),
  },
  {
    title: 'Destek biletlerini cevapla',
    body: (
      <ul className={ul}>
        <li>
          <b>Telegram Merkezi → Destek</b>. Açık ve kapalı biletler ayrı durur; bilet numarası, isim, sponsor ya da metinle arayabilirsin.
        </li>
        <li>
          “Hazır cevap ekle…” listesinden seçtiğin cevap kutuya yazılır; düzeltip <b>Çözüldü olarak gönder</b> ya da <b>Reddet</b>. Cevap üyeye özelden gider.
        </li>
        <li>Kırmızı “Cevapsız” etiketi, biletin belirlenen süreden uzun süredir üstlenilmediğini gösterir.</li>
        <li>Biletleri Telegram’daki yetkili grubundan, bilete yanıt vererek de cevaplayabilirsin.</li>
        <li>
          <b>Şifre talebi</b>: üye Destek botuna <span className={code}>/sifre</span> yazar. Telegram hesabı üyeliğine bağlıysa bot tek kullanımlık, 15 dakikalık şifre
          yenileme bağlantısını kendisi gönderir, sana iş düşmez. Bağlı değilse talep “Şifre talebi” türünde bilet olarak gelir: kullanıcı adını ve kayıtlı e-postasını
          karşılaştır, sonra <b>Üyeler → üye → Şifre → Bağlantı üret</b> ile bağlantıyı kopyalayıp bilete cevap olarak gönder.
        </li>
        <li>
          <b>Affiliate taşıma</b>: üye sitede hesap menüsündeki <b>Affiliate&apos;ini taşı</b> satırından ya da botun /start menüsünden talep açar. Talepler{' '}
          <b>Destek → Affiliate taşıma</b>da durur: <b>Sponsora ilettim</b>, <b>Taşındı</b> ya da <b>Reddet</b>. &quot;Affiliate bağlantını Alkanka&apos;ya taşı&quot;
          görevi sadece görev açıldıktan sonra &quot;Taşındı&quot; yapılan talepleri sayar; görevden önce taşınmış hesaplar puan almaz.
        </li>
      </ul>
    ),
  },
  {
    title: 'Baskın ya da spam varsa',
    body: (
      <ol className={ol}>
        <li>
          Grupta <span className={code}>/kilit</span> yaz; grup hemen kilitlenir. Açmak için <span className={code}>/kilitac</span>.
        </li>
        <li>
          <b>Telegram Merkezi → Koruma → Son 30 dakikada girenleri çıkar</b>: son gelenler 10 dakikalığına çıkarılır, kalıcı ban olmaz.
        </li>
        <li>
          <b>Şüphelileri tara</b> toplu üretilmiş isimleri ve birlikte giren hesapları listeler. Bunlar ipucudur; kararı sen verirsin.
        </li>
        <li>
          <b>Temizlik</b> sekmesi: bir kişinin son 48 saatteki mesajlarını sil, silinmiş hesapları çıkar.
        </li>
        <li>
          Grup komutları (yanıt vererek): <span className={code}>/uyar</span> <span className={code}>/sustur 60</span> <span className={code}>/ac</span>{' '}
          <span className={code}>/ban</span> <span className={code}>/gban</span> <span className={code}>/sil</span> <span className={code}>/temizle 50</span>{' '}
          <span className={code}>/guvenilir</span>
        </li>
      </ol>
    ),
  },
  {
    title: 'Sitedeki sohbeti moderatör hesabıyla yönet',
    body: (
      <ul className={ul}>
        <li>
          <b>Üyeler</b> bölümünde üyenin kartındaki <b>Rol ver</b> kutusundan <b>Moderatör</b> rolünü ver. O üye sitedeki sohbette isimlerin altı noktalı çizgili olduğunu görür; panele girmesi gerekmez.
        </li>
        <li>
          İsme tıklayınca <b>Mesajı sil</b>, <b>10 dakika</b>, <b>1 saat</b>, <b>24 saat sustur</b> ve <b>Susturmayı kaldır</b> çıkar. Silinen mesaj Telegram grubundan da silinir; susturulan kişi
          siteden de gruptan da yazamaz.
        </li>
        <li>Görevli rolündeki üyeler ve bot duyuruları susturulamaz. Bot grupta yönetici değilse işlem sadece sitede geçerli olur; ekrandaki not bunu söyler.</li>
        <li>
          Her silme ve susturma, kimin yaptığıyla birlikte <b>Telegram Merkezi → Kayıtlar</b>’a yazılır.
        </li>
        <li>
          Üye siteden yazınca mesajı Telegram grubuna sade düşer: üst satırda kalın adı, altında mesajı. Rolü varsa (Moderatör, Sponsor Destek…) adının yanında simgesiyle rolü, yoksa taktığı rozet yazar: <span className={code}>Ahmet · Moderatör</span>
        </li>
        <li>
          <b>Telegram’da silinen mesaj siteden de kalkar</b>: üye kendi mesajını ya da moderatör bir mesajı grupta silince, o mesaj site sohbetinden de
          kaldırılır. Telegram silinen mesajı bota haber vermediği için bot, site sohbeti açıkken ekrandaki mesajları Telegram’a sorar; en yeni mesajlar
          bir dakika içinde, daha eskiler birkaç dakika içinde kalkar. Grupta düzenlenen mesajın sitedeki yazısı da yeni haline döner.
        </li>
        <li>
          Jako’nun etkinlik hatırlatması gruba <b>Canlı izle</b> butonuyla düşer; buton siteyi açar. Sitedeki sohbet akışında aynı duyuru düz yazıyla görünür.
        </li>
      </ul>
    ),
  },
  {
    title: 'Kanal kapanırsa ve istatistik',
    body: (
      <ul className={ul}>
        <li>
          <b>Durum → Dayanıklılık → Güncel kanal adresi</b>: sitedeki tüm Telegram linkleri ve botların yazıları bu tek adresi kullanır. Yeni adresi yazınca hepsi birden döner (değiştirmek
          kurulum izni ister).
        </li>
        <li>
          <b>Üye köprüsü</b>: Telegram’ını siteye bağlamış ve özelden yazılabilen üye sayısı. Kanal giderse yeni adresi onlara DM duyuruyla ulaştırırsın.
        </li>
        <li>
          <b>Telegram davet linkleri</b>: her reklama ayrı link aç, hangi linkten kaç kişi geldiğini gör. Saldırı bir linkten geliyorsa sadece onu iptal et.
        </li>
        <li>
          <b>Durum → İstatistik</b>: son 7 ya da 30 günde mesaj, yazan kişi, giriş, çıkış ve en yoğun saatler. Telegram görüntülenme sayısını botlara vermez.
        </li>
      </ul>
    ),
  },
]

const SETUP_STEPS: GuideStep[] = [
  {
    title: 'İlk kurulum sırası',
    body: (
      <ol className={ol}>
        <li>
          Telegram’da <span className={code}>@BotFather</span> → <span className={code}>/newbot</span> ile botu aç, token’ı al. Grupta çalışacak bot için{' '}
          <span className={code}>/setprivacy → Disable</span> yap.
        </li>
        <li>Botu çalışacağı grup ve kanallarda yönetici yap (mesaj silme, kullanıcı yasaklama, davet, sabitleme; kanalda mesaj gönderme ve düzenleme).</li>
        <li>
          <b>Botlar → Bot ekle &amp; aktarım</b>: token’ı yapıştırıp botu bağla, hedef kanalları ekle, <b>Test</b>’e bas. Token’ı ve gizli otomatik kontrol
          adresini sadece ana yönetici görür, ekler ve yeniler; diğer hesaplar bağlı bota hedef kanal ekleyebilir.
        </li>
        <li>
          <b>Koruma &amp; destek → Telegram Merkezi → Kurulum</b>: Bekçi, Destek ve Postçu rollerine bot ata, korunacak grupları ve gizli kayıt grubunu ekle.
        </li>
        <li>
          Oran, KankaTV ve Canlı Sohbet için ayrı bot kullan: bir bot tek bir dinleme adresine bağlanır, aynı botu iki ana işe veremezsin.
        </li>
        <li>
          Bitince <b>Durum → Durum</b>’da her şeyin yeşil olduğunu kontrol et.
        </li>
      </ol>
    ),
  },
  {
    title: 'Botların kaynakları, kuralları ve butonları',
    body: (
      <ul className={ul}>
        <li>
          Her botun ayarı, kaynakları, kuralları ve kaydı kendi sayfasındadır (<b>Botlar</b> grubu). Bütün botların okuduğu kanal ve grupları yan yana görmek için{' '}
          <b>Kanallar &amp; kaynaklar → Kaynaklar</b>; satırdaki <b>Botun sayfasını aç</b> seni doğru bota götürür.
        </li>
        <li>
          <b>Özel Oran Botu</b>: her kaynağın <b>Paylaşım kuralı ve butonlar</b> kutusunda neyin paylaşılacağını seç: sadece oran içerenler, anahtar kelime geçenler
          ya da hepsi. Kurala takılan post paylaşılmaz, <b>Bekleyen ve atlanan postlar</b> kutusuna düşer; istersen oradan <b>Yine de paylaş</b>.
        </li>
        <li>
          Oran postu kanalımıza kaynağın yazısıyla değil, kendi düzenimizle gider: kalın başlık, altında etiket, her maç ve bahsi, eski oran üstü çizili
          yeni oran kalın, en yüksek bahis ve katılım şartı. Maçı sadece görselde yazan ya da oranı rakamla değil premium emojiyle yazan oran postunda eksik olan görselden okunur. Freespin, bonus, turnuva gibi
          kampanya postları oran sayılmaz.
        </li>
        <li>
          <b>Kazandı / limit doldu</b> cevabı ancak kaynak post o oranla ilgiliyse yazılır: oranın postuna cevapsa, oranın postu düzenlendiyse, takım adı
          geçiyorsa ya da yalın bir “Kazandı” notuysa. İçinde “kazanan” geçen kampanya postu hiçbir oranı kazandı saymaz.
        </li>
        <li>
          Oran botu fotoğrafı, videoyu, GIF’i ve albümü taşır. Dosya alınamazsa ne olacağını <b>Görseli, videosu ya da albümü alınamayan post</b> alanında seç: yazıyla
          paylaşılsın ya da beklesin.
        </li>
        <li>
          <b>Değiştirme kuralları</b>: kaynağın <b>Metin ve linkleri düzenle</b> kutusunda satır satır kural eklenir (kelime, kullanıcı adı, link, alan adı, buton
          linki). Bütün kaynaklarda geçerli olacak kuralı <b>Ortak değiştirme kuralları</b>’na yaz; aynı şey için kaynağın kendi kuralı varsa o geçerlidir.
        </li>
        <li>
          <b>Bonus ve kampanya postları</b>: oran botunun oransız paylaştığı post ve Post Paylaşım’ın sponsor grubundan aldığı post kanala aynı düzende gider: kalın
          başlık, altında site adı ve etiketi, şartlar liste hâlinde, kod dokununca kopyalanan yazıyla. Şartların sözleri değişmez. Kaynağın kendi postunda işleyen
          emoji çağrıları (“Emojileri döktür”, “50 emoji gerekiyor”) kanala taşınmaz. Post Paylaşım’da sponsor adı <b>Destek</b> ayarındaki sponsor listesinden okunur.
        </li>
        <li>
          <b>Oran botunda hangi post hangi kanala gider</b>: oranı okunan post özel oran kanalına gider. Oranı olmayan post (kampanya, bonus, duyuru) özel oran
          kanalına <b>gitmez</b>, ana kanala (Duyuru kanalı) gider; bot o kanalda da yönetici olmalı. Bu postun altına “… giriş” butonu konur ve yazıdaki linkler,
          kaynağın <b>Sponsor linki</b> alanına yazdığın adrese çevrilir. Alanı boş bırakırsan ve site aynı adla <b>Sponsorlar</b> listesinde açıksa oradaki
          giriş adresi kullanılır; sponsorun adresi listede değişince postlar da yeni adrese gider. İkisi de yoksa ya da ana kanal kayıtlı değilse post
          hiçbir kanala gitmez, <b>Bekleyen ve atlanan postlar</b> kutusunda sebebiyle bekler; linki girip <b>Yine de paylaş</b> dersin. Kampanya
          postlarının gitmesi için kaynağın paylaşım kuralı <b>Hepsi</b> ya da <b>Anahtar kelime</b> olmalıdır; <b>Sadece oran</b> kuralında oranı olmayan
          post atlanır.
        </li>
        <li>
          <b>Butonlar</b>: kanal aktarımında ve oran botunda kaynak başına, Post Paylaşım’da sponsor başına post altı butonu eklenir. Kaynak postun kendi butonları da
          taşınabilir; linkleri kurallara göre değişir. Albüme buton konmadığı için albümde yazı ve butonlar ayrı mesaj olarak gider.
        </li>
      </ul>
    ),
  },
  {
    title: 'Bekçi ve Koruma ayarları',
    body: (
      <ul className={ul}>
        <li>
          <b>Bekçi</b>: yasaklı kelimeler, uyarı ve susturma, flood, izinli linkler, iletilen mesajlar, yapay zekâ moderasyonu, yeni gelene doğrulama (tek buton, emoji ya da özelden).
        </li>
        <li>
          <b>Koruma</b>: baskın modu, toplu üye ekleme, yorum kalkanı, karantina, içerik türleri, koordineli spam, gizlenmiş reklam, isim nöbeti, sessiz saatler ve alarmlar. Hepsi kapalı
          başlar.
        </li>
        <li>
          Koruma’daki <b>Önerilen ayarları doldur</b> formu önerilen değerlerle doldurur; gözden geçirip kaydetmeden hiçbir şey değişmez.
        </li>
        <li>
          <b>Gruba özel ayar</b> ile sohbet grubunu ve yorum grubunu farklı sertlikte tutabilirsin.
        </li>
        <li>Yöneticilere ve güvenilir işaretli üyelere Bekçi dokunmaz; testi sıradan bir hesapla yap.</li>
      </ul>
    ),
  },
  {
    title: 'Oto cevap, karşılama ve sayaç',
    body: (
      <ul className={ul}>
        <li>
          <b>Oto Cevap</b>: grupta “site” ya da “sponsor” yazılınca bot butonlu cevap verir. “turnuvalar”, “market” ve “görevler” için hazır kurallar listede gelir; yazısını, butonunu
          değiştirebilir ya da silebilirsin. Biri sadece bir sponsorun adını ya da adresini sorunca o sponsorun sitesine giden buton çıkar; başka bir şey soran mesaja çıkmaz (“Sponsor adı yazılınca o sponsorun butonu gitsin” kutusu). Kendi kurallarını da
          ekleyebilirsin (en fazla 30, kural başına 10 kelime); her kurala görsel, renkli ve premium emojili buton eklenir. “Yeni kural (en üste)” boş kural açar; her kuralda yukarı/aşağı
          taşı, kopyala ve sil (onay ister) düğmeleri var. Sildiğin hazır kuralı “Silinen hazır kuralları geri getir” ile geri alırsın. Değişiklikler Kaydet’e basınca geçer; kelimesi ve cevabı
          boş kalan kural kaydedilmez. Cevaplar 10 dakika sonra kendiliğinden silinir.
        </li>
        <li>
          <b>Karşılama mesajı</b>: yeni üyeye atılır; <span className={code}>{'{isim}'}</span> yazdığın yere üyenin adı gelir.
        </li>
        <li>
          <b>Sayaç</b>: haftanın en çok yazanlarını sayar, pazartesi listeyi gruba atar ve ödülleri yükler. Grupta <span className={code}>/liste</span> ve{' '}
          <span className={code}>/ben</span> çalışır.
        </li>
        <li>
          <b>Destek</b> ayarları: yetkili grubu, sponsor grupları, hazır cevaplar ve cevapsız bilet uyarısı.
        </li>
        <li>
          <b>Yeni sponsor grubu</b>: sponsorla ortak grubu aç, Destek botunu ekleyip yönetici yap. Sonra ya <b>Destek → Sponsor destek grupları</b>nda sponsor adını ilk
          kutuya, grubu ikinci kutuya yazıp <b>Ekle</b> de, ya da o grupta <span className={code}>/sponsor Sponsor Adı</span> yaz (komut sadece yetkili grubundaki ekip
          üyelerinde çalışır). Aynı sponsor ya da aynı grup yeniden eklenirse eski kaydın yerine geçer.
        </li>
      </ul>
    ),
  },
  {
    title: 'Ayar geçmişi ve yedek',
    body: (
      <ul className={ul}>
        <li>
          <b>Telegram Merkezi → Ayar geçmişi</b>: kim neyi değiştirdi. <b>Bundan önceki hâle dön</b> yanlış kaydedilen ayarı geri alır.
        </li>
        <li>
          <b>Yedeği indir</b> tüm Bekçi, Koruma, Destek, Oto Cevap ve Sayaç ayarlarını tek dosyaya indirir; <b>Yedekten yükle</b> geri getirir. Bot ve sohbet bağlantılarına dokunmaz.
        </li>
        <li>Büyük bir değişiklikten önce bir yedek indir.</li>
      </ul>
    ),
  },
  {
    title: 'Maliyet: bunlar veritabanını uyandırır',
    body: (
      <ul className={ul}>
        <li>Veritabanı uyanık kaldığı her saat faturaya yazılır. Aşağıdakiler açıkken Telegram siteye çok daha sık bildirim gönderir.</li>
        <li>
          <b>Tepki (emoji) seli</b> (Koruma): en ağırı; hareketli grupta veritabanı neredeyse hiç uyumaz.
        </li>
        <li>
          <b>Kanal girişleri alarmı</b> ve <b>Yönetici ve bot yetkisi alarmı</b> (Koruma): her giriş ve çıkış bildirilir.
        </li>
        <li>
          <b>Açık Telegram davet linki</b> (Dayanıklılık): aynı giriş bildirimleri. Kampanya bitince linki iptal et.
        </li>
        <li>
          <b>Dış zamanlayıcı</b> (Bot ekle &amp; aktarım): ne kadar sık çağırırsa o kadar pahalı; çoğu zaman gerekmez.
        </li>
      </ul>
    ),
  },
]

const FULL_GUIDE: GuideStep = {
  title: 'Tam kılavuz: her ekran, adım adım',
  body: (
    <div className="flex flex-col gap-2">
      <p>
        Buradaki başlıklar özet. BotFather adımları, yetki tablosu, bütün grup komutları, acil durum planı ve sorun giderme tablosu tam kılavuzda. Sadece panele giriş yapmış
        hesaplara açılır; sitede yayınlanmaz.
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <a className={link} href={GUIDE_URL} target="_blank" rel="noreferrer">
          Tam kılavuzu aç
          <span className="sr-only"> (yeni sekmede açılır)</span>
        </a>
        <a className={link} href={`${GUIDE_URL}?indir=1`} download="alkanka-telegram-kilavuz.html">
          Kılavuzu indir
        </a>
      </p>
    </div>
  ),
}

/** Each account is shown only the steps for the screens its permissions open. */
export function TgGuide({ access }: { access: TelegramAccess }) {
  const steps = [LAYOUT, ...(access.posts ? POST_STEPS : []), ...(access.mod ? MOD_STEPS : []), ...(access.setup ? SETUP_STEPS : []), FULL_GUIDE]
  return <FeatureGuide id="telegram-kilavuz" title="Telegram kullanım kılavuzu" subtitle="Post Merkezi, koruma, destek, DM duyuru ve kanal kapanırsa yapılacaklar" steps={steps} />
}
