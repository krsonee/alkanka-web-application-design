/**
 * What each Telegram tab is for, in one line, plus the words staff search with.
 * Shown under the tab bar, in "Tüm bölümler" and in the Telegram search box.
 * A new Telegram tab gets a line here too.
 */
export const TG_TAB_HINTS: Record<string, { hint: string; words?: string }> = {
  'post-new': { hint: 'Kanala ya da gruba görselli, videolu, butonlu post hazırla, önizle ve gönder.', words: 'post at gönder paylaş görsel video gif buton premium emoji taslak önce bana gönder duyuru kanal' },
  'post-list': { hint: 'Panelden gönderilen postların listesi: düzenle, sil, oy ve çekiliş sonuçlarına bak.', words: 'gönderilen geçmiş düzenle sil oy anket çekiliş üyeye özel' },
  'post-plans': { hint: 'Taslaklar, şablonlar ve ileri bir saate kurulan postlar.', words: 'zamanla zamanlı ileri tarih taslak şablon plan' },
  'post-rules': { hint: 'Telegram’dan elle atılan postlar ve bu postlara uygulanan kanal kuralı.', words: 'elle manuel panel dışı kanal kuralı' },
  'post-dm': { hint: 'Bota başlamış üyelere özelden duyuru: kitle, görsel, buton, zamanlama ve sonuç raporu.', words: 'dm özel mesaj toplu duyuru üyelere kitle turnuva bildirimi' },
  mirror: { hint: 'Bot tokenı ekle; kaynak kanallardan hedef kanallara otomatik aktarım ve cron adresi.', words: 'bot ekle token yeni bot kanal aktarımı kaynak hedef cron bağlantı ayna' },
  chat: { hint: 'Sitedeki canlı sohbeti Telegram grubuyla eşleyen bot ve bağlantısı.', words: 'site sohbeti canlı sohbet grup webhook eşleme mesaj silme' },
  odds: { hint: 'Sponsor kanallarındaki özel oranları okuyup özel oran kanalına atan bot: kaynaklar, sponsor linki, kuyruk.', words: 'oran özel oran kaynak sponsor linki kuyruk kazandı kaybetti kampanya bonus' },
  kankatv: { hint: 'Maçta gol olunca kanala ve bildirime giden KankaTV mesajları.', words: 'gol kankatv maç bildirim' },
  tvbets: { hint: 'KankaTV’de maç sırasında açılan canlı etkinlikler ve sonuçları.', words: 'canlı etkinlik kankatv tahmin maç' },
  approvals: { hint: 'Onay bekleyen işleri personelin grubuna haber veren bot.', words: 'bildirim onay personel çekim talep haber' },
  share: { hint: 'Bir kanaldaki postu kurala göre başka kanallara paylaşan bot: sponsor adı, alt yazı, butonlar.', words: 'post paylaşım paylaş kural alt yazı sponsor tetikleyici' },
  sysbuttons: { hint: 'Botların kendiliğinden gönderdiği sabit butonların yazısı, rengi ve emojisi.', words: 'buton renk emoji sabit buton bot butonları turnuva butonu' },
  supportmenu: { hint: 'Destek botunun /start sonrası menüsü: sorular, Genel butonu, sponsor ve konu butonları.', words: 'start menü destek sponsor butonu konu butonu' },
  hub: {
    hint: 'Bekçi (grup koruması), destek biletleri, otomatik cevap, sponsor grupları, kayıtlar ve ayar geçmişi.',
    words: 'bekçi koruma ban sustur doğrulama captcha spam link destek bilet sponsor grubu otomatik cevap oto cevap karşılama sessiz saatler tepki kayıtlar log ayar geçmişi yedek geri al kurulum rol',
  },
  invite: { hint: 'Kanal ve grup için davet linki ayarı.', words: 'davet linki katılım' },
  channels: { hint: 'Sitenin gösterdiği Telegram kanal adresleri.', words: 'kanal adresi kullanıcı adı kanal değiştir' },
  sources: { hint: 'Botların okuduğu bütün kaynak kanalların tek listesi; satıra basınca o botun sayfası açılır.', words: 'kaynak kaynaklar liste sponsor kanal' },
  strip: { hint: 'Sitenin üstündeki Telegram şeridinin yazısı ve linki.', words: 'şerit site şeridi tanıtım banner' },
  status: { hint: 'Botların çalışıp çalışmadığı, hataların tek listesi ve onarım düğmeleri.', words: 'durum hata çalışmıyor onar sağlık' },
  resilience: { hint: 'Kanal kapanırsa yedek kanala geçiş, kampanya davet linkleri ve kanal sağlığı.', words: 'yedek kanal geçiş kapandı kampanya linki dayanıklılık' },
  'tg-stats': { hint: 'Kanal ve grupların üye, mesaj ve büyüme istatistikleri.', words: 'istatistik üye sayısı büyüme rapor' },
}
