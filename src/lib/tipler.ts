export interface Transfer {
  belgeId?: string
  not?: string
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
  beyanname?: string
  ozetBeyan?: string
  gtip?: string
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
  btkYaziNo?: string
  cocText?: string
  navlunFaturaNo?: string
  navlunTutar?: string | number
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
