/**
 * Every command the guard bot answers in a protected group. The panel turns each on or off
 * and can give it extra names; the bot reads the same list, so the two never drift apart.
 */

export type CommandId =
  | 'kurallar'
  | 'liste'
  | 'ben'
  | 'ban'
  | 'unban'
  | 'kick'
  | 'gban'
  | 'sustur'
  | 'ac'
  | 'uyar'
  | 'affet'
  | 'guvenilir'
  | 'sil'
  | 'temizle'
  | 'hayalet'
  | 'kilit'
  | 'kilitac'

export type CommandSpec = {
  id: CommandId
  /** Names that always work, the first one shown in the panel. */
  names: string[]
  who: 'herkes' | 'yonetici'
  group: 'Üye komutları' | 'Ceza' | 'Ceza kaldırma' | 'Temizlik' | 'Grup'
  what: string
  usage: string
}

export const GROUP_COMMANDS: CommandSpec[] = [
  { id: 'kurallar', names: ['kurallar'], who: 'herkes', group: 'Üye komutları', what: 'Grup kurallarını yazar (Bekçi → kurallar metni).', usage: '/kurallar' },
  { id: 'liste', names: ['liste'], who: 'herkes', group: 'Üye komutları', what: 'Haftanın en çok yazan üyelerini ve ödülleri gösterir.', usage: '/liste' },
  { id: 'ben', names: ['ben'], who: 'herkes', group: 'Üye komutları', what: 'Yazan kişinin bu haftaki sırasını ve mesaj sayısını söyler.', usage: '/ben' },

  { id: 'ban', names: ['ban', 'banla'], who: 'yonetici', group: 'Ceza', what: 'Kişiyi gruptan kalıcı atar ve mesajlarını siler.', usage: 'Mesajına yanıt: /ban [sebep]' },
  { id: 'kick', names: ['at', 'kick'], who: 'yonetici', group: 'Ceza', what: 'Kişiyi gruptan çıkarır; isterse linkle geri katılabilir.', usage: 'Mesajına yanıt: /at' },
  { id: 'gban', names: ['gban'], who: 'yonetici', group: 'Ceza', what: 'Kişiyi korunan bütün gruplardan atar (genel yasak).', usage: 'Mesajına yanıt: /gban [sebep]' },
  { id: 'sustur', names: ['sustur', 'mute'], who: 'yonetici', group: 'Ceza', what: 'Kişinin yazmasını süreli kapatır (varsayılan 60 dk, en fazla 30 gün).', usage: 'Mesajına yanıt: /sustur 120' },
  { id: 'uyar', names: ['uyar', 'warn'], who: 'yonetici', group: 'Ceza', what: 'Uyarı verir; uyarı sınırı dolunca Bekçi ayarındaki ceza uygulanır.', usage: 'Mesajına yanıt: /uyar [sebep]' },

  { id: 'unban', names: ['banac', 'unban', 'yasakkaldir'], who: 'yonetici', group: 'Ceza kaldırma', what: 'Banı kaldırır; kişi linkle yeniden katılabilir.', usage: 'Mesajına yanıt ya da: /banac @kullanici · /banac 123456789' },
  { id: 'ac', names: ['ac', 'aç', 'unmute'], who: 'yonetici', group: 'Ceza kaldırma', what: 'Susturmayı kaldırır, kişi yeniden yazabilir.', usage: 'Mesajına yanıt ya da: /ac @kullanici' },
  { id: 'affet', names: ['affet'], who: 'yonetici', group: 'Ceza kaldırma', what: 'Kişinin bütün uyarılarını sıfırlar.', usage: 'Mesajına yanıt: /affet' },
  { id: 'guvenilir', names: ['guvenilir', 'güvenilir'], who: 'yonetici', group: 'Ceza kaldırma', what: 'Kişiyi güvenilir listeye ekler; Bekçi bir daha ona dokunmaz.', usage: 'Mesajına yanıt: /guvenilir' },

  { id: 'sil', names: ['sil'], who: 'yonetici', group: 'Temizlik', what: 'Yanıt verilen mesajı siler; yanıtsız yazılırsa bütün sohbeti silme onayı sorar.', usage: 'Mesajına yanıt: /sil' },
  { id: 'temizle', names: ['temizle', 'purge'], who: 'yonetici', group: 'Temizlik', what: 'Son mesajları toplu siler (son 48 saat, Telegram sınırı).', usage: 'Başlangıç mesajına yanıt: /temizle · ya da /temizle 50' },
  { id: 'hayalet', names: ['hayalet'], who: 'yonetici', group: 'Temizlik', what: 'Silinmiş Telegram hesaplarını gruptan çıkarır.', usage: '/hayalet' },

  { id: 'kilit', names: ['kilit'], who: 'yonetici', group: 'Grup', what: 'Grubu kilitler, sadece yöneticiler yazar.', usage: '/kilit' },
  { id: 'kilitac', names: ['kilitac'], who: 'yonetici', group: 'Grup', what: 'Grup kilidini açar.', usage: '/kilitac' },
]

export type CommandSetting = { on: boolean; extra: string[] }
export type CommandSettings = Partial<Record<CommandId, CommandSetting>>

export const COMMAND_NAME_MAX = 24
export const COMMAND_EXTRA_MAX = 5

/** Telegram allows a-z, 0-9 and _ in commands; Turkish letters still reach the bot as typed text. */
export function cleanCommandName(raw: string) {
  return raw
    .trim()
    .replace(/^\/+/, '')
    .toLocaleLowerCase('tr')
    .replace(/[^a-z0-9_çğıöşü]/g, '')
    .slice(0, COMMAND_NAME_MAX)
}

export function cleanCommandSettings(raw: unknown): CommandSettings {
  const out: CommandSettings = {}
  if (!raw || typeof raw !== 'object') return out
  const taken = new Set(GROUP_COMMANDS.flatMap((c) => c.names))
  for (const spec of GROUP_COMMANDS) {
    const v = (raw as Record<string, unknown>)[spec.id]
    if (!v || typeof v !== 'object') continue
    const s = v as { on?: unknown; extra?: unknown }
    const extra: string[] = []
    for (const name of Array.isArray(s.extra) ? s.extra : []) {
      const clean = typeof name === 'string' ? cleanCommandName(name) : ''
      if (!clean || taken.has(clean) || extra.length >= COMMAND_EXTRA_MAX) continue
      taken.add(clean)
      extra.push(clean)
    }
    out[spec.id] = { on: s.on !== false, extra }
  }
  return out
}

/** The command a typed name stands for, or null when it is unknown or switched off. */
export function resolveCommand(name: string, settings: CommandSettings): CommandId | null {
  const typed = name.toLocaleLowerCase('tr')
  for (const spec of GROUP_COMMANDS) {
    const s = settings[spec.id]
    if (spec.names.includes(typed) || s?.extra.includes(typed)) return s?.on === false ? null : spec.id
  }
  return null
}
