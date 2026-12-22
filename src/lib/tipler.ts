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
  girisGumrukKodu?: string | number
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
  tseBelgeNo?: string
  tseOnayTarihi?: string
  ulmRaporNo?: string
  ulmTarih?: string
  evrakLink?: string
  tseEgzozPdfUrl?: string
  tseRaporPdfUrl?: string
  ulmPdfUrl?: string
  cocUrl?: string
  cocTrUrl?: string
  not?: string
}
