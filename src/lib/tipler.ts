export interface Transfer {
  belgeId?: string
  not?: string
  tutar?: string | number
  doviz?: string
  tarih?: string
  bankaAdi?: string
  subeAdi?: string
  subeKodu?: string
  eftKodu?: string
  bilgeBankaKodu?: string
}

/**
 * Portal `decl` kaydı. Yalnızca bu ekranın okuduğu alanlar tanımlı.
 * Kayıtlar elle, Excel'den ve ajanlardan geldiği için değer türleri karışıktır.
 */
export interface Arac {
  firma?: string
  marka?: string
  model?: string
  yil?: string | number
  renk?: string
  sasi?: string
  imei?: string
  /** Portal geleneği: ağırlık değil, IMEI numarasıdır. */
  brut?: string
  evrak?: string
  kapanisTarih?: string
  evrakler?: Record<string, boolean | number | string>
  evraklerManuel?: Record<string, boolean>
  /** Geliş tarihi */
  tarih?: string | number
  ekSure?: string | number
  antTarih?: string | number
  /** Beyanname tescil tarihi */
  beynmCif?: string | number
  /** Kıymet veriliş / geliş */
  kiymVv?: string | number
  kiymGt?: string | number
  /** Kıymet yazışması */
  kiymetYaziNo1?: string
  kiymetYaziNo2?: string
  tekitTarih?: string | number
  kiymetGelenCevap?: string
  beyanname?: string
  ozetBeyan?: string
  gtip?: string
  net?: string | number
  netAgirlik?: string | number
  yakitTahrikManuel?: string
  yakitTahrik?: string
  yakitTuru?: string
  yakit?: string
  hibritSinifi?: string
  motorNo?: string
  mensei?: string
  menseiManuel?: boolean
  tirPlaka?: string
  plaka?: string
  tirUlke?: string
  tirUlkeKodu?: string
  girisGumrukKodu?: string | number
  girisGumrukKaynak?: string
  mrnNo?: string
  faturaNo?: string
  faturaTarih?: string
  faturaTarihi?: string
  bilgeBankaKodu?: string
  bilgeBankaKoduManuel?: boolean
  banka28Kilit?: string
  teslim?: string
  teslimSekli?: string
  gonderici?: string
  fatura?: string | number
  kiymet?: string | number
  gvm?: string | number
  gv?: string | number
  emy?: string | number
  trt?: string | number
  kdvm?: string | number
  kdvTutari?: string | number
  toplamVergi?: string | number
  atrNo?: string
  atrTarih?: string
  btkYaziNo?: string
  cocText?: string
  navlunFaturaNo?: string
  navlunFaturaTarih?: string
  navlunTutar?: string | number
  sigortaTutar?: string | number
  transferler?: Transfer[]
  tseSablon?: Record<string, string>
  tseBasvuruNo?: string
  tseBasvuruGonderildi?: boolean
  tseBelgeNo?: string
  tseOnayTarihi?: string
  ulmRaporNo?: string
  ulmTarih?: string
  evrakLink?: string
  /** Drive dosya kimliği → son değişiklik zamanı */
  taranmisEvraklar?: Record<string, string>
  /** v2: evrak listesinden kaldırılan dosya kimlikleri ve elle verilen sıra (virgülle). */
  evrakGizli?: Record<string, boolean>
  evrakSira?: string
  /** Drive dosya kimliği → evrak ajanının okuduğu bilgi */
  evrakAjani?: Record<string, { ad?: string; tur?: string } | null>
  tsePaket?: { apmUrl?: string; egzozUrl?: string; ulmUrl?: string; tutanakUrl?: string }
  tseEgzozPdfUrl?: string
  tseRaporPdfUrl?: string
  ulmPdfUrl?: string
  cocUrl?: string
  cocTrUrl?: string
  not?: string
  // Beyanname Kartı'nın okuduğu alanlar
  cikisUlke?: string
  gondericiKodu?: string
  teslimKart?: string
  rejimKodu?: string
  rejimKoduManuel?: boolean
  motorNoManuel?: boolean
  otvMuafiyetAck?: string
  otvOrani?: string | number
  otvOran?: string | number
  otv?: string | number
  motorGucu?: string | number
  kw?: string | number
  silindirHacmi?: string | number
  motorHacmi?: string | number
  cc?: string | number
  motor?: string
  silindirSayisi?: string | number
  ticariAd?: string
  ceker?: string
  dortCeker?: boolean | string
  tseTarih?: string
  vergiNo?: string
  firmaVergiNo?: string
  navlunToplam?: string | number
  navlunManuel?: boolean
  antrepoTarihi?: string
  antrepoBeyanname?: string
  antrepoNo?: string
  antrepoEvrakVar?: boolean
  evrakAlanlari?: Record<string, unknown>
}

/** Portal `kiymet` kaydı. */
export type KiymetKaydi = Pick<Arac, 'marka' | 'model' | 'yil' | 'renk' | 'sasi' | 'tarih' | 'fatura' | 'kiymet'> & {
  durum?: string
}

/** Portal `gelecekData` kaydı; tanımlı olmayan alanlar da ayrıntıda gösterilir. */
export interface GelecekArac {
  firma?: string
  marka?: string
  model?: string
  yil?: string | number
  renk?: string
  sasi?: string
  fatura?: string | number
  cikisUlke?: string
  tahminiGelis?: string
  gonderici?: string
  gondericiEori?: string
  gtip?: string
  ihracatEsyaKodu?: string
  durum?: string
  not?: string
  eklenmeTarihi?: string
  kaynak?: string
  /** Evrak ajanı ekledi, portalda henüz kontrol edilip kaydedilmedi. */
  taslak?: boolean
  evrakLink?: string
  tseSablon?: Record<string, unknown>
  [alan: string]: unknown
}

/** Portal `cariData[firma]` satırı. Borç artı, tahsilat eksi tutarla yazılır. */
export interface CariHareket {
  tarih?: string
  aciklama?: string
  sasi?: string
  gumrukBedeli?: number | string
  tseBedeli?: number | string
  /** Eski kayıt biçimi */
  tutar?: number | string
  birim?: string
  tur?: string
  odendi?: boolean
  isTahsilat?: boolean
  isCikti?: boolean
  avansKalani?: boolean
  devirKaydi?: boolean
}

/** Portal `firmMeta[firma]`; giriş bilgileri bilerek tanımlı değildir ve okunurken atılır. */
export interface FirmaMeta {
  vergiNo?: string
  tcNo?: string
  isArchived?: boolean
}
