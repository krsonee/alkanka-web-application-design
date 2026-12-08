export const OFFICIAL_PLATFORMS = ['instagram', 'youtube', 'x'] as const
export type OfficialPlatform = (typeof OFFICIAL_PLATFORMS)[number]

export const OFFICIAL_LABEL: Record<OfficialPlatform, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  x: 'X (Twitter)',
}

export function isOfficialPlatform(value: unknown): value is OfficialPlatform {
  return typeof value === 'string' && (OFFICIAL_PLATFORMS as readonly string[]).includes(value)
}

export const officialRedirectPath = (platform: OfficialPlatform) => `/panel/sosyal-donus/${platform}`
export const officialStartPath = (platform: OfficialPlatform) => `/panel/sosyal-baglan/${platform}`

export type OfficialView = {
  platform: OfficialPlatform
  hasApp: boolean
  clientIdHint: string | null
  account: { id: string; name: string } | null
  connectedAt: string | null
  expiresAt: string | null
  lastError: string | null
}

export const OFFICIAL_SETUP: Record<
  OfficialPlatform,
  { console: string; consoleLabel: string; idLabel: string; secretLabel: string; steps: string[]; note: string }
> = {
  instagram: {
    console: 'https://developers.facebook.com/apps/',
    consoleLabel: 'Meta for Developers',
    idLabel: 'Instagram uygulama kimliği (App ID)',
    secretLabel: 'Instagram uygulama gizli anahtarı (App Secret)',
    steps: [
      'Instagram uygulamasında hesabı Profesyonel hesaba çevir (Ayarlar → Hesap türü → İşletme ya da İçerik üreticisi).',
      'Meta for Developers sitesinde "Uygulama oluştur" de, tür olarak "İşletme"yi seç.',
      'Uygulamaya "Instagram" ürününü ekle ve "Instagram girişi ile API kurulumu" yolunu seç.',
      '"İşletme girişi ayarları" bölümünde Yönlendirme URI kutusuna aşağıdaki adresi yapıştır.',
      'Aynı sayfadaki Instagram uygulama kimliğini ve gizli anahtarını buraya gir, kaydet, sonra "Hesabı bağla"ya bas.',
    ],
    note: 'Uygulama Meta incelemesinden geçene kadar sadece uygulamada rolü olan hesaplar bağlanabilir. Post atma izni (instagram_business_content_publish) için uygulama incelemesine başvurmak gerekir.',
  },
  youtube: {
    console: 'https://console.cloud.google.com/',
    consoleLabel: 'Google Cloud Console',
    idLabel: 'OAuth istemci kimliği (Client ID)',
    secretLabel: 'OAuth istemci gizli anahtarı (Client Secret)',
    steps: [
      'Google Cloud Console\'da yeni bir proje aç.',
      'API\'ler ve Hizmetler → Kitaplık bölümünden "YouTube Data API v3" ve "YouTube Analytics API"yi etkinleştir.',
      'OAuth izin ekranını "Harici" olarak kur; uygulama adı ve destek e-postasını gir, kanal sahibi Google hesabını test kullanıcısı olarak ekle.',
      'İstemciler → "OAuth istemci kimliği oluştur" → tür "Web uygulaması"; Yetkili yönlendirme URI\'lerine aşağıdaki adresi ekle.',
      'İstemci kimliğini ve gizli anahtarı buraya gir, kaydet, sonra "Hesabı bağla"ya bas ve kanalın Google hesabıyla giriş yap.',
    ],
    note: 'İzin ekranı "Test" durumundayken bağlantı 7 günde bir düşer; "Uygulamayı yayınla" ile bu biter. Google\'ın API denetimi bitene kadar API ile yüklenen videolar gizli (private) kalır; denetim başvurusu ayrıca yapılır.',
  },
  x: {
    console: 'https://developer.x.com/en/portal/dashboard',
    consoleLabel: 'X Developer Portal',
    idLabel: 'OAuth 2.0 Client ID',
    secretLabel: 'OAuth 2.0 Client Secret',
    steps: [
      'X Developer Portal\'da proje ve uygulama oluştur. Post atmak için ücretli API paketi gerekebilir.',
      'Uygulamada "User authentication settings" → Düzenle: izinler "Read and write", tür "Web App, Automated App or Bot".',
      'Callback URI kutusuna aşağıdaki adresi, Website URL kutusuna https://alkanka.com adresini yaz.',
      '"Keys and tokens" sekmesindeki OAuth 2.0 Client ID ve Client Secret\'ı buraya gir, kaydet, sonra "Hesabı bağla"ya bas.',
    ],
    note: 'Bağlantı yapılırken tarayıcıda Alkanka\'nın resmi X hesabıyla giriş yapmış olmalısın.',
  },
}
