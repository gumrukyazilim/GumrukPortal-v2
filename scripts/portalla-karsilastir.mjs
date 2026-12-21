// v2 süre/ardiye/TSE/kıymet hesaplarını mevcut portalın kendi fonksiyonlarıyla
// uydurma kayıtlar üzerinde karşılaştırır. "gemini pro.html" yalnızca okunur.
// Çalıştırma: npm run karsilastir
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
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
].join('\n')
const portal = vm.createContext({ console })
portal.window = portal
vm.runInContext(kod, portal)

const paket = await rolldown({ input: ['arac', 'bicim', 'ardiye'].map((m) => yol(`../src/lib/${m}.ts`)) })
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

console.log(`${sayi} karşılaştırma, ${farklar.length} fark`)
if (farklar.length) {
  console.log(farklar.slice(0, 8))
  process.exit(1)
}
