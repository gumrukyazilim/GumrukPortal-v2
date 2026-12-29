// v2 süre/ardiye/TSE/kıymet hesaplarını mevcut portalın kendi fonksiyonlarıyla
// uydurma kayıtlar üzerinde karşılaştırır. "gemini pro.html" yalnızca okunur.
// Çalıştırma: npm run karsilastir
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { rolldown } from 'rolldown'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const html = readFileSync(yol('../../gemini pro.html'), 'utf8')

function parca(bas, son) {
  const a = html.indexOf(bas)
  const b = html.indexOf(son, a)
  if (a < 0 || b < 0) throw new Error(`Portalda bulunamadı: ${bas}`)
  return html.slice(a, b)
}

const kod = [
  parca('window.fixExcelDate=function', 'window.formatNumber=function'),
  parca('window.calculateVehicleMetrics=function', 'window.editFirmMeta='),
  parca('window.TARIFE_YEDEK =', 'window.tarifeYukle ='),
  parca('window.tarifeYilIcin = function', "document.addEventListener('DOMContentLoaded'"),
  parca('window._analizArdiyeTL = function', '// Bir aracın ödenen ardiyesi'),
  parca('window.aracKapaliMi=function', 'window.updateDashboardStats=function'),
  parca('window.getVehicleOrigin = function', '// ===== DİNAMİK ROZET RENDER MOTORU'),
  parca('window.bkGecerliTransferIdVar = function', 'window.bkEvrakKontrol = function'),
  parca('window.bkTutarNormalize = function', 'window.bkDovizNormalize'),
  parca('window.MARKA_MENSE_MAP = [', '// Akıllı menşe motoru'),
  parca('window.MENSE_FABRIKA = [', '// Yeşil menşe rozeti'),
  parca('window.bkVinUlke = function', 'window.getMenseiFromVIN'),
  parca('window.bkTransferNo = function', '// Transfer satırında kısa banka adı'),
  parca('window.YAKIT_TAHRIK = {', '// GTİP yakıt sınıfıyla çelişiyorsa'),
  parca('window.sendWhatsApp = function', 'window.openExcelModal='),
  parca('window.ardiyeVeriHazirla = function', '// Şablonu tek sayfa yatay A4'),
  parca('window._cariBedellerGetir = function', '// Verilen borcu açık avanslardan'),
  `window.kartBakiyesi = function(hList) { ${parca('let totG=0, totT=0;', "let bakiye='';")} return { g: totG, t: totT } }`,
].join('\n')
const portal = vm.createContext({ console })
portal.window = portal
vm.runInContext(kod, portal)

const paket = await rolldown({
  input: [...['arac', 'bicim', 'ardiye', 'kunye', 'cari', 'durum-mesaji', 'cari-yaz', 'tse-hazirlik', 'dilekce', 'dilekce-sablonlari'].map((m) => yol(`../src/lib/${m}.ts`)), yol('../src/components/ardiye-sablonu.tsx')],
  external: /^react/,
})
const { output } = await paket.generate({ format: 'esm' })
const yukle = async (ad) => {
  const { writeFileSync, mkdirSync } = await import('node:fs')
  const klasor = yol('../node_modules/.tmp/karsilastir/')
  mkdirSync(klasor, { recursive: true })
  for (const p of output) writeFileSync(klasor + p.fileName, p.code)
  return import(new URL(`../node_modules/.tmp/karsilastir/${ad}.js`, import.meta.url))
}
const v2 = await yukle('arac')
const bicim = await yukle('bicim')
const ardiye = await yukle('ardiye')
const kunye = await yukle('kunye')
const cari = await yukle('cari')
const mesaj = await yukle('durum-mesaji')
const cariYaz = await yukle('cari-yaz')
const dilekce = await yukle('dilekce')
const tseHazirlik = await yukle('tse-hazirlik')
const { SABLONLAR } = await yukle('dilekce-sablonlari')
const { ArdiyeSablonu } = await yukle('ardiye-sablonu')

let tohum = 20261221
const rast = () => ((tohum = (tohum * 1103515245 + 12345) % 2147483648) / 2147483648)
const sec = (l) => l[Math.floor(rast() * l.length)]
const bugun = new Date()
bugun.setHours(0, 0, 0, 0)
const gun = (en) => {
  const d = new Date(bugun)
  d.setDate(d.getDate() - Math.floor(rast() * en))
  return bicim.tarihYaz(d)
}

const farklar = []
let sayi = 0
const esit = (ad, eski, yeni, kayit) => {
  sayi++
  if (eski !== yeni) farklar.push({ ad, eski, yeni, kayit: JSON.stringify(kayit) })
}

for (let i = 0; i < 20_000; i++) {
  const d = {
    evrak: sec(['Açık', 'Açık', 'Açık', 'acik', 'Kapalı', 'kapali']),
    tarih: rast() < 0.95 ? gun(140) : '',
    ekSure: rast() < 0.4 ? gun(110) : '',
    antTarih: rast() < 0.3 ? gun(100) : '',
    beynmCif: rast() < 0.3 ? gun(60) : '',
    kiymVv: rast() < 0.4 ? gun(60) : '',
    kiymGt: '',
    sasi: sec(['WBA', 'SAL', '1FA', 'JTM', 'W1N', 'SZZ', 'KMH']) + '1',
    marka: sec(['BMW', 'LAND ROVER', 'MINI', 'FORD', 'AUDI']),
    teslim: sec(['CIF', 'EXW', '']),
    atrNo: sec(['', '-', 'A 1']),
    imei: sec(['', '123456789012345']),
    navlunTutar: sec(['', '0', '1500.50']),
    transferler: sec([undefined, [{ belgeId: '2026-12345' }], [{ belgeId: '-' }], [{ not: 'ref 1234567' }]]),
    evraklerManuel: sec([undefined, { T_ID: true }]),
    evrakler: sec([undefined, { TSE: true }, { TSE: 1, ATR: false }, { TSE: '2', COC: true, T_ID: true }]),
  }
  // Veriliş olmadan geliş tarihi portal arayüzünde oluşmaz; yalnızca ikisi birlikte denenir.
  if (d.kiymVv && rast() < 0.5) d.kiymGt = gun(30)

  const e = portal.calculateVehicleMetrics(d)
  const y = v2.satirYap(d, i, ardiye.YEDEK_TARIFE, bugun)
  const kapali = portal.aracKapaliMi(d)
  esit('kapalı', kapali, !y.acik, d)
  esit('kıymette', portal.kiymetteBekliyor(d), y.kiymette, d)
  if (!kapali && d.tarih) {
    esit('geçen gün', e.gecenGun, y.gecenGun, d)
    esit('ardiye', e.ardiye, y.ardiye, d)
    esit('kalan gün', e.klnGun, y.kalanGun, d)
    esit('ilk süre', e.ilkSureSonu, y.ilkSureSonu, d)
    esit('son tarih', e.klnSonTarih, y.sonTarih, d)
    if (!y.kiymette) esit('son gün', e.sonGun, y.sonGun, d)
    const k = y.kiymetSuresi
    if (d.kiymVv) esit('kıymet süresi', e.kiymGecen, k && (k.dondu ? k.gun : `${k.gun} Gün`), d)
    else esit('kıymet süresi yok', null, k, d)
  }
  for (const r of v2.evrakDurumlari(d)) esit(`rozet ${r.tip}`, portal.bkAnaTabloRozetTamam(d, r.tip), r.tamam, d)
  const eskiRozet = portal.REGION_BADGES[portal.getVehicleOrigin(d.sasi, d.marka)].filter((r) => r !== 'TSE')
  if (d.teslim === 'EXW') eskiRozet.push('N_FATURA')
  const eskiEksik = kapali ? [] : portal.REGION_BADGES[portal.getVehicleOrigin(d.sasi, d.marka)]
    .concat(d.teslim === 'EXW' ? ['N_FATURA'] : [])
    .filter((r) => (r === 'TSE' ? y.tse !== 2 : !portal.bkAnaTabloRozetTamam(d, r)))
  esit('eksik evrak', [...eskiEksik].sort().join(), y.eksikler.map((e) => e.tip).sort().join(), d)
  esit('rozet listesi', eskiRozet.join(), v2.evrakDurumlari(d).map((r) => r.tip).join(), d)
}

for (let g = 0; g <= 400; g++) {
  esit('ardiye tutarı', portal._analizArdiyeTL(g, 2026), ardiye.ardiyeTutari(g, [145, 725, 1160, 1450]), g)
}
for (const s of ['166.119', '38500.5', '38.500,00', '38500', '1.234.567,89', '1,234,567.89', '12,5', '0', '']) {
  const eski = portal.bkTutarNormalize(s)
  esit('sayı', eski === '' ? null : Number(eski), bicim.sayiOku(s), s)
}

// Künye: menşe (her WMI ve 11. hane), yakıt tipi ve transfer listesi
const HANE = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'
const wmiler = [...portal.MENSE_FABRIKA.flatMap((g) => [...g.wmi])]
for (const a of HANE) for (const b of HANE) wmiler.push(`${a}${b}X`)
wmiler.push('TRU', 'TSM', 'TMB', 'TMA', 'U5Y', 'U6Y', 'UU1')
for (const w of wmiler) for (const h of HANE) {
  const sasi = `${w}ZZZ12345`.slice(0, 10) + h + '123456'
  esit('menşe', portal.bkVinUlke(sasi), kunye.sasidenMense(sasi), sasi)
}
for (const s of ['', 'WB', 'WBA123', 'ZFF1', undefined]) esit('menşe kısa', portal.bkVinUlke(s), kunye.sasidenMense(s), s)
for (let i = 0; i < 5_000; i++) {
  const d = {
    yakitTahrikManuel: sec([undefined, undefined, '', 'DİZEL', 'GEÇERSİZ']),
    yakitTahrik: sec([undefined, undefined, 'BENZİN-HİBRİT']),
    yakitTuru: sec([undefined, '', 'Benzin', 'Dizel', 'Elektrikli', 'Hibrit', 'Dizel+Elektrikli', 'Benzin+LPG', 'Diesel / Electric', 'Petrol']),
    hibritSinifi: sec([undefined, '', 'OVC-HEV', 'NOVC-HEV', '-']),
    gtip: sec([undefined, '870360109000', '8703.70', '870323199000']),
    tseSablon: sec([undefined, { 'tse-yakitTuru': 'Hibrit', 'tse-gtipNo': '870360' }]),
    transferler: Array.from({ length: Math.floor(rast() * 4) }, () => ({
      belgeId: sec(['', '26000000123456789012345/1', '26000000123456789012345', '999999999999999999', '2026-12345', undefined]),
      tutar: sec(['', '1000', '2500.5']), tarih: sec(['', '01.12.2026']), bankaAdi: sec(['', 'ÖRNEK BANKASI']), not: sec(['', 'ref'])
    })),
  }
  esit('yakıt', portal.getAracYakitTuru(d).etiket, kunye.yakitTipi(d), d)
  const ozet = (l) => l.map((t) => [t.belgeId, t.tutar, t.tarih, t.not].map((x) => x || '').join('|')).join(' ; ')
  esit('transferler', ozet([...portal.bkTransferTekil(d.transferler)]), ozet(v2.transferleriBul(d)), d.transferler)
}

// Cari: bakiye ve kullanılmamış ön ödeme, eski ve yeni kayıt biçimiyle
for (let i = 0; i < 5_000; i++) {
  const liste = Array.from({ length: 1 + Math.floor(rast() * 8) }, () => ({
    tarih: gun(300), sasi: sec(['', '', ' ', 'ORNEK1', 'ORNEK2']), tur: sec(['alacak', 'borc']),
    odendi: sec([undefined, false, true]), isTahsilat: sec([undefined, false, true]),
    ...sec([
      { gumrukBedeli: sec([0, 1750, -1750, '1200.5']), tseBedeli: sec([0, 12000, -12000.25]) },
      { tutar: sec([500, '750.25', 0]), birim: sec([undefined, 'EUR', 'TRY', 'usd']) },
    ]),
  }))
  portal.cariData = { F: liste }
  const y = cari.cariSatirlari({ F: liste }, [])[0]
  const b = portal.kartBakiyesi(liste)
  const a = portal._cariAvansToplam('F')
  const yuvarla = (n) => (Math.round(n * 100) / 100 || 0)
  esit('cari €', yuvarla(b.g), yuvarla(y.g), liste)
  esit('cari ₺', yuvarla(b.t), yuvarla(y.t), liste)
  esit('ön ödeme €', yuvarla(a.g), yuvarla(y.avans.g), liste)
  esit('ön ödeme ₺', yuvarla(a.t), yuvarla(y.avans.t), liste)
}

// Cari hareket ekleme: portalın kendi kayıt fonksiyonlarıyla aynı satır ve aynı bakiye
{
  const alan = {}
  let kutular = []
  const sahteDom = {
    getElementById: (id) => (id in alan ? { value: alan[id], remove() {} } : null),
    querySelectorAll: () => kutular.map((value) => ({ value })),
  }
  const p = vm.createContext({ console, document: sahteDom, saveCariData() {}, alert: (m) => { throw new Error(m) } })
  p.window = p
  p.renderCariTable = () => {}
  p.formatTRDate = () => bicim.tarihYaz(bugun)
  p.formatNumber = String
  vm.runInContext([
    parca('window._hareketKaydetYeni = function', 'window.cariHareketSilByGroup = function'),
    parca('window._thKaydet = function', '// --- AKILLI TAHSİLAT'),
  ].join('\n'), p)
  const sirali = (o) => JSON.stringify(o, Object.keys(o).filter((k) => k !== 'v2Id').sort())
  for (let i = 0; i < 2_000; i++) {
    const tur = sec(['borc', 'tahsilat'])
    const birim = sec(['g', 't', 'gt'])
    const tutar = () => Math.round(rast() * 5_000_000) / 100 + 1
    const g = birim !== 't' ? tutar() : 0
    const t = tur === 'tahsilat' ? (g ? 0 : tutar()) : birim !== 'g' ? tutar() : 0
    const sasi = sec(['', 'ORNEK000001'])
    const aciklama = sec(['BMW X5', 'Örnek işlem', 'Nakit'])
    const eski = [{ aciklama: 'devir', gumrukBedeli: sec([0, 300, -900]), tseBedeli: sec([0, 4000]) }]
    p.cariData = { F: structuredClone(eski) }
    for (const k of Object.keys(alan)) delete alan[k]
    alan['cari-firma-sec'] = 'F'
    if (tur === 'borc') {
      kutular = sasi ? [`${aciklama}|${sasi}`] : []
      Object.assign(alan, { 'hareket-manuel-input': aciklama, 'hareket-gumruk-input': String(g), 'hareket-tse-input': String(t) })
      p._hareketKaydetYeni(-1)
    } else {
      p._thSecimBirim = g ? 'EUR' : 'TRY'
      Object.assign(alan, { 'th-tutar': String(g || t), 'th-aciklama': aciklama })
      p._thKaydet()
    }
    const yeni = cariYaz.satirKur({ tur, g, t, aciklama, sasi: tur === 'borc' ? sasi : '' }, 'v2-x', bugun)
    esit('cari satırı', sirali(p.cariData.F[0]), sirali(yeni), { tur, g, t })
    const b = portal.kartBakiyesi(p.cariData.F)
    const y = cariYaz.bakiye([yeni, ...eski])
    esit('ekleme sonrası €', Math.round(b.g * 100), Math.round(y.g * 100), eski)
    esit('ekleme sonrası ₺', Math.round(b.t * 100), Math.round(y.t * 100), eski)
  }
}

// Dilekçe taslağı: aynı alanlarla portalın ürettiği belgede v2'nin her paragrafı geçmeli
{
  const alan = {}
  const p = vm.createContext({ console })
  p.window = p
  p.document = { getElementById: (id) => (id in alan ? { get value() { return alan[id] }, set value(v) { alan[id] = v } } : null) }
  vm.runInContext([
    parca('window._dlkBugunBosluklu =', 'window._dlkFirmaKimlik ='),
    parca('window.parseParaTR = function', 'window._dlkNum ='),
    parca('window.kiymetEksikBeyanFarki =', 'window.DILEKCE_SABLONLARI = {'),
    `${parca('window.DILEKCE_SABLONLARI = {', '\n};')}\n};`,
    parca('window._dlkDate = function', 'window._dlkAlanId ='),
    parca('window._dlkPara = function', '// Bugünün tarihi GG.AA.YYYY'),
    `window._dlkBugun = () => '${bicim.tarihYaz(bugun)}' `,
    parca('window.dilekceHtmlUret = function', 'window.dilekceOnizleGuncelle = function'),
    parca('window.cleanBrand = function', '};') + '};',
    parca('window.findDistributor = function', '\n};') + '\n};',
  ].join('\n'), p)
  p._dlkAlanId = (a) => a.domId || `dlk-f-${a.id}`
  p._dlkEsc = (x) => String(x ?? '')
  p.getFirmaDetay = (f) => ({ tamUnvan: f, imzaYetkilisi: '........................', adres: '', vergiDairesi: '', vergiNo: '' })
  const duz = (x) => String(x).replace(/<br>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

  for (const marka of ['BMW', 'Land Rover', 'MERCEDES-BENZ', 'audi', 'Citroën', 'CHEVROLET', 'bilinmeyen']) {
    esit('distribütör', p.findDistributor(marka).replace(/^\.+$/, ''), dilekce.distributorBul(marka), marka)
  }
  for (const [anahtar, s] of Object.entries(SABLONLAR)) {
    for (let i = 0; i < 60; i++) {
      for (const k of Object.keys(alan)) delete alan[k]
      const girilen = {}
      for (const a of s.alanlar) {
        if (a.hesaplanan) continue
        const bos = rast() < 0.3 && a.id !== 'distributor'
        const v = bos ? '' : a.tip === 'date' ? '2026-03-09' : a.etiket.includes('€') ? sec(['12500', '98.750,50', '140000']) : `${a.id.toUpperCase()}-X`
        girilen[a.id] = alan[p._dlkAlanId(p.DILEKCE_SABLONLARI[anahtar].alanlar.find((x) => x.id === a.id))] = v
      }
      const belge = duz(p.dilekceHtmlUret(anahtar))
      esit(`dilekçe tarihi ${anahtar}`, true, belge.includes(duz(dilekce.dilekceMetni(anahtar, girilen, bugun).split('\n')[0])), { belge })
      const govde = dilekce.dilekceMetni(anahtar, girilen, bugun)
        .replace(/^Tarih:[^\n]*\n\n/, '').replace(/^[^\n]*\n/, '').replace(/\n?Saygılarımızla[\s\S]*$/i, '')
      for (const blok of govde.split(/\n\s*\n/)) {
        const b = duz(blok.trim().replace(/^konu\s*:/i, '').replace(/^\s*ekler\s*:/i, ''))
        if (!b || /^\.{3,}$/.test(b) || /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(b)) continue
        esit(`dilekçe ${anahtar}`, true, belge.includes(b), { b, belge })
      }
    }
  }
}

// Dilekçe ön doldurma: aynı araç seçildiğinde portalın alanlara yazdığı değerler v2 ile aynı olmalı
{
  const alan = {}
  const p = vm.createContext({ console })
  p.window = p
  p.document = { getElementById: (id) => (id in alan ? { get value() { return alan[id] }, set value(v) { alan[id] = v } } : null) }
  vm.runInContext([
    `${parca('window.DILEKCE_SABLONLARI = {', '\n};')}\n};`,
    parca('window._dlkBugunBosluklu =', 'window._dlkFirmaKimlik ='),
    parca('window._dlkCezaKararNo = function', '// Bilinen firma → imza yetkilisi'),
    parca('window._dlkIsoDate = function', 'window.dilekcelerInit ='),
    parca('window.getKiymetYaziBilgileri = function', 'window.dilekceKIYMETViaGAS'),
    parca('window.cleanBrand = function', '};') + '};',
    parca('window.findDistributor = function', '\n};') + '\n};',
    parca('window.dilekceAracSecildi = function', 'window._dlkMahreceFirmaDoldur = function'),
  ].join('\n'), p)
  p.getFirmaDetay = (f) => ({ tamUnvan: f, imzaYetkilisi: '........................' })
  p.trToIso = (x) => p._dlkIsoDate(x)
  p.dilekceOnizleGuncelle = () => {}
  p._dlkMahreceFirmaDoldur = () => {}
  for (const [anahtar, s] of Object.entries(SABLONLAR)) {
    for (let i = 0; i < 200; i++) {
      const olsun = (v) => (rast() < 0.6 ? v : sec(['', undefined]))
      const d = {
        firma: 'ÖRNEK OTOMOTİV', sasi: 'ORNEKSASI00000001', marka: sec(['BMW', 'Audi', 'Bilinmeyen']), model: olsun('X5'), yil: olsun('2026'),
        beyanname: olsun('26341200IM000001'), fatura: olsun('100000'), kiymet: olsun('125000'), ozetBeyan: olsun('26DE1'),
        kiymVv: olsun('01.02.2026'), kiymGt: olsun('05.03.2026'), tekitTarih: olsun('10.03.2026'), tarih: olsun('11.01.2026'),
        antTarih: olsun('12.01.2026'), beynmCif: olsun('15.04.2026'), dosyaNo: olsun('D-1'), kiymetYaziNo1: olsun('Y-1'),
        tekitNo: olsun('T-2'), kiymetGelenCevap: olsun('C-9'), uzlasmaNo: olsun('U-3'), uzlasmaMakbuzTarih: olsun('01.05.2026'),
        uzlasmaMakbuzNo: olsun('M-4'), cezaKararNo: olsun('K-5'),
        ekTahakkuklar: sec([undefined, [{ tur: 'CEZA_KARARI', kararNo: 'CK-7' }], [{ tur: 'X', kararNo: '12CK3' }]]),
      }
      const sablon = p.DILEKCE_SABLONLARI[anahtar]
      for (const k of Object.keys(alan)) delete alan[k]
      for (const a of sablon.alanlar) alan[p._dlkAlanId?.(a) ?? a.domId ?? `dlk-f-${a.id}`] = typeof a.varsayilan === 'function' ? a.varsayilan() : a.varsayilan ?? ''
      p.declarationsData = [d]
      p._dlkAktifSablon = anahtar
      p.dilekceAracSecildi('0')
      const v = dilekce.onDoldur(anahtar, { arac: d }, alan['dlk-f-vkn'] ?? '', bugun)
      for (const a of sablon.alanlar) {
        if (a.hesaplanan || a.id === 'imza') continue
        const eski = String(alan[a.domId ?? `dlk-f-${a.id}`] ?? '').replace(/^\.+$/, '').trim()
        esit(`ön doldurma ${anahtar}.${a.id}`, eski, v[a.id] ?? '', d)
      }
    }
  }
}

// TSE hazırlık: GTİP ↔ yakıt kuralı denetim motoruyla; özet beyan ve şasi biçimi portalın VPS gövdesiyle aynı
{
  const motor = readFileSync(yol('../../denetim-motoru.js'), 'utf8')
  const d = vm.createContext({})
  const bas = motor.indexOf('function gtipAlt(')
  vm.runInContext(motor.slice(bas, motor.indexOf('// ── Marka:', bas)), d)
  const yakitlar = ['', 'Benzin', 'Dizel', 'Elektrikli', 'Hibrit', 'Dizel+Elektrikli', 'LPG', 'PETROL', 'diesel']
  for (const a of ['21', '22', '23', '24', '31', '32', '33', '40', '50', '60', '70', '80', '90', '10']) {
    for (const on of ['8703', '8704', '8711']) {
      for (const yakit of yakitlar) {
        const gtip = `${on}.${a}.19.00.11`
        const eski = !!d.gtipYakitDenetle(gtip, yakit)?.celiski
        esit('GTİP ↔ yakıt', eski, !!tseHazirlik.gtipYakitCeliskisi(gtip, yakit), { gtip, yakit })
      }
    }
  }
  const DM = vm.createContext({})
  const kb = motor.indexOf('function kgAyristir(')
  vm.runInContext(motor.slice(kb, motor.indexOf('\n  }', kb) + 4), DM)
  const gb = motor.indexOf('var KILO_UST_SINIR')
  vm.runInContext(motor.slice(gb, motor.indexOf('// Elle girilen metni', gb)), DM)
  for (const v of ['', 0, '0', 3130, '3130', '3.130 kg', '2475.000000', '2518,000', 50000, '50.000', 50001, '50.001', '1234567', '0003130000', '359297350037874', 'yok', '1 850', '1.850', '12,5', '1,234.5', '1.234,5']) {
    esit('net kilo geçerli', DM.kiloGecerli(v), tseHazirlik.kiloGecerli(v), v)
  }
  const baglanti = readFileSync(yol('../../tse-baglanti.js'), 'utf8')
  const vin = new RegExp(baglanti.match(/const VIN_RE = \/(.*?)\/;/)[1])
  const ozet = new RegExp(baglanti.match(/if \(!\/(.*?)\/\.test\(ozet\)\)/)[1])
  for (const x of ['', 'ab', '26ABC123', '26 ABC 123', 'X'.repeat(30), 'X'.repeat(31), '26-ABC-12345', 'şşşşşşşş', 'wdb12345678901234', 'WDB1234567890123O']) {
    const k = Object.fromEntries(tseHazirlik.kontroller({ sasi: x, ozetBeyan: x }, 1).map((y) => [y.ad, y.durum === 'tamam']))
    esit('şasi biçimi', vin.test(x.trim().toUpperCase()), k['Şasi'], x)
    esit('özet beyan biçimi', ozet.test(x.trim().toUpperCase()), k['Özet beyan'], x)
  }
}

// WhatsApp mesajı: evraklar elle işaretliyken portalın metniyle harfi harfine aynı olmalı
portal.FIRMA_WHATSAPP = { 'ÖRNEK OTOMOTİV': '900000000000' }
portal.open = (u) => { portal.sonAdres = u }
for (let i = 0; i < 2_000; i++) {
  const evrakler = Object.fromEntries(['ATR', 'COC', 'COO', 'EORI', 'ART44', 'ONAY', 'IMEI', 'T_ID'].map((t) => [t, rast() < 0.7]))
  evrakler.TSE = sec([0, 1, 2, true, '1', undefined])
  const d = {
    firma: 'ÖRNEK OTOMOTİV', marka: sec(['BMW', 'LAND ROVER', '']), model: sec(['X5 40D', undefined]), yil: sec(['2026', 2025, '']),
    sasi: sec(['WBA1', 'SAL1', '1FA1', 'JTM1', '']), tarih: sec(['01.12.2026', '']), beyanname: sec(['', '26341200IM000001']),
    evrak: sec(['Açık', '']), teslim: sec(['EXW', 'CIF', '']), evrakler, evraklerManuel: { T_ID: true },
  }
  portal.declarationsData = [d]
  portal.sendWhatsApp(0, 'decl')
  const eski = decodeURIComponent(portal.sonAdres.split('?text=')[1])
  esit('whatsapp', eski, mesaj.durumMesaji(v2.satirYap(d, 0, ardiye.YEDEK_TARIFE, bugun)), d)
}

// Ardiye kırılımı
for (let g = 1; g <= 200; g++) {
  const gelis = new Date(bugun)
  gelis.setDate(gelis.getDate() - g + 1)
  const v = portal.ardiyeVeriHazirla([{ tarih: bicim.tarihYaz(gelis) }], bugun, { acik: [145, 725, 1160, 1450] })
  const ozet = (l) => l.filter((b) => b.gun > 0).map((b) => [b.gun, b.birim, b.tutar].join('x')).join()
  esit('ardiye kırılımı', ozet(v.bantlar), ozet(ardiye.ardiyeKirilimi(g, [145, 725, 1160, 1450])), g)
}

// Yazdırılan ardiye tablosu: hücre hücre metin, birleşik hücre, hizalama, renk ve sütun genişliği aynı mı?
const tabloOzeti = (h) => h.replaceAll('&#x27;', '&#39;').match(/<table|<\/tr>|<col [^>]*>|<td[^>]*>[^<]*|<div[^>]*>[^<]+/g).map((p) => {
  const [, etiket, yazi] = p.match(/^(<[^>]*>?)([^]*)$/)
  const bicimler = ['text-align', 'color', 'width', 'font-size', 'font-weight', 'height'].map((o) => {
    const l = [...etiket.matchAll(new RegExp(`[;"]${o}:([^;"]+)`, 'g'))]
    return l.length ? `${o}:${l.at(-1)[1]}` : ''
  })
  return [etiket.match(/^<\/?\w+/)[0], etiket.match(/colspan="\d+"/i)?.[0].toLowerCase() ?? '', ...bicimler, yazi].join('|')
}).join('\n')
const tarifeler = { 2026: { acik: [150, 730, 1170, 1460], girisCikis: 377, yukleme: 251 } }
for (let i = 0; i < 1000; i++) {
  const gun = sec([1, 20, 21, 50, 51, 80, 81, 1 + Math.floor(rast() * 700)])
  const cikis = new Date(2026, Math.floor(rast() * 12), 1 + Math.floor(rast() * 28))
  const gelis = new Date(cikis)
  gelis.setDate(gelis.getDate() - gun + 1)
  const d = {
    tarih: bicim.tarihYaz(gelis), firma: sec(['ÖRNEK "A" & B LTD', "O'NEIL <X>", '']),
    sasi: sec(['WVWTEST1234567890', ' abc12 ', '']), beyanname: sec(['26341200IM00012345', '12', '']),
  }
  const vergiNo = sec(['0000000000', ''])
  const p = portal.ardiyeVeriHazirla([d], cikis, tarifeler[2026], { vergiNo })
  const y = ardiye.ardiyeVerisi(d, gun, tarifeler, cikis, vergiNo)
  esit('ardiye tablosu', tabloOzeti(portal.ardiyeSablonHtml(p)), tabloOzeti(renderToStaticMarkup(createElement(ArdiyeSablonu, { v: y }))), d)
  esit('ardiye dosya adı', p.dosyaAdi, `${y.dosyaAdi}.pdf`, d)
}

console.log(`${sayi} karşılaştırma, ${farklar.length} fark`)
if (farklar.length) {
  console.log(farklar.slice(0, 8))
  process.exit(1)
}
