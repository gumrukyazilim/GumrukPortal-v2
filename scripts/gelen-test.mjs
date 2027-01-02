// Doğrudan gelen araç ekleme ve geri alma kurallarını sahte bir depoda sınar; Firebase'e bağlanmaz.
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rolldown } from 'rolldown'

async function yukle(ad) {
  const paket = await rolldown({ input: fileURLToPath(new URL(`../src/lib/${ad}.ts`, import.meta.url)) })
  const { output } = await paket.generate({ format: 'esm' })
  const hedef = new URL(`../node_modules/.tmp/${ad}.mjs`, import.meta.url)
  mkdirSync(new URL('.', hedef), { recursive: true })
  writeFileSync(hedef, output[0].code)
  return import(hedef.href)
}
const m = await yukle('gelen-ekle')
const gl = await yukle('gelecek-ekle')
const k = await yukle('kiymet-temizlik')
const c = await yukle('cari-yaz')
const gunluk = await yukle('gunluk')

const kopya = (x) => (x === undefined || x === null ? null : JSON.parse(JSON.stringify(x)))
// Gerçek korumalar kullanılır: her liste yazımı kendi fark denetiminden geçmek zorunda.
function sahte(veri) {
  const oku = (y) => y.split('/').reduce((x, a) => x?.[a], veri) ?? null
  const koy = (y, d) => {
    const p = y.split('/'), son = p.pop()
    // Firebase ardışık sayı anahtarlarını dizi olarak döndürür.
    const ust = p.reduce((x, a, i) => (x[a] ??= /^\d+$/.test(p[i + 1] ?? son) ? [] : {}), veri)
    // Firebase boş listeyi saklamaz.
    if (d === null || (Array.isArray(d) && !d.length)) delete ust[son]
    else ust[son] = kopya(d)
  }
  const liste = (yol, fn, korur) => {
    if (depo.reddet === yol) return false
    // İlk çağrı boş önbellekle olabilir; sunucuda veri varsa gerçek listeyle yeniden çağrılır.
    let s = fn(null)
    if (oku(yol) !== null) s = fn(kopya(oku(yol)))
    if (s === undefined || s === null) return false
    assert.ok(korur(oku(yol), s), `fark denetimi: ${yol}`)
    koy(yol, s)
    return true
  }
  const depo = {
    veri, reddet: '',
    oku: async (y) => kopya(oku(y)),
    async islem(y, fn) {
      if (depo.reddet && y.startsWith(`${depo.reddet}/`)) return false
      const s = fn(kopya(oku(y)))
      if (s === undefined || s === null) return false
      koy(y, s)
      return true
    },
    listeIslem: async (y, fn) => liste(y, fn, c.listeFarkiUygun),
    kiymetIslem: async (fn) => liste('kiymet', fn, k.kiymetFarkiUygun),
    cikarIslem: async (y, fn) => liste(y, fn, m.cikarmaFarkiUygun),
    guncelle: async (yama) => { for (const [y, d] of Object.entries(yama)) koy(y, d) },
  }
  return depo
}

const bugun = new Date(2027, 0, 2, 12)
let no = 0
const kim = () => ({ kim: 'test', simdi: bugun.getTime() + no, kayitNo: `k${++no}` })
const SASI = 'WBATEST1000000999'
const giris = (ek = {}) => ({ ...m.bosGelen(bugun), firma: 'örnek otomotiv', marka: 'bmw', model: 'x5', sasi: SASI, fatura: '45000,50', ...ek })
const eski = { firma: 'ÖRNEK OTOMOTİV', sasi: 'ESKI000001', marka: 'AUDI' }
const dolu = () => sahte({
  decl: [eski], firm: { 'ÖRNEK OTOMOTİV': [eski] }, firmNames: ['ÖRNEK OTOMOTİV'], kiymet: [{ sasi: 'ESKI000001' }],
  cariData: { 'ÖRNEK OTOMOTİV': [{ sasi: 'ESKI000001', gumrukBedeli: 5 }] },
})
const durum = (depo) => Object.values(depo.veri.v2Kayit ?? {}).map((x) => x.durum)

// Kurallar
assert.equal(m.bosGelen(bugun).tarih, '2027-01-02')
assert.equal(m.bosGelen(bugun).teslim, 'CIF')
assert.match(m.gelenHatasi(giris({ firma: '' })), /zorunlu/)
assert.match(m.gelenHatasi(giris({ tarih: '' })), /zorunlu/)
assert.match(m.gelenHatasi(giris({ sasi: '' })), /Şasi/)
assert.match(m.gelenHatasi(giris({ fatura: 'abc' })), /Fatura/)
for (const net of ['', '-', '2150', '2.150', '2150,5']) assert.equal(m.gelenHatasi(giris({ net })), null, net)
for (const net of ['50001', '353912345678901', 'abc', '0']) assert.match(m.gelenHatasi(giris({ net })), /Net ağırlık/, net)
assert.deepEqual(m.bosOnemliAlanlar(giris()), ['Gönderici / İhracatçı', 'GTİP Kodu', 'Özet Beyan No', 'IMEI Numarası'])

// Kayıt biçimi: portaldaki saveDeclEntry alanları
const satir = m.gelenKayit(giris(), ['ÖRNEK OTOMOTİV'])
assert.deepEqual(Object.keys(satir), ['firma', 'marka', 'model', 'yil', 'renk', 'sasi', 'tarih', 'ekSure', 'antTarih', 'beynmCif', 'kiymVv', 'kiymGt',
  'kiymetYaziNo1', 'kiymetYaziNo2', 'tekitTarih', 'yakitTahrikManuel', 'kiymetGelenCevap', 'kapanisTarih', 'evrak', 'teslim', 'beyanname', 'ozetBeyan',
  'fatura', 'kiymet', 'evrakLink', 'gonderici', 'gtip', 'brut', 'net'])
assert.deepEqual([satir.firma, satir.marka, satir.tarih, satir.evrak, satir.fatura], ['ÖRNEK OTOMOTİV', 'BMW', '02.01.2027', 'Açık', '45.000,50'])
assert.equal(m.gelenKayit(giris({ fatura: '45000.5' })).fatura, '45.000,5')
assert.equal(m.gelenKayit(giris({ fatura: '45.000,50' })).fatura, '45.000,50')

// Ekleme: beş yer, mevcut satırlar yerinde, harf farkı ikinci firma açmaz
let depo = dolu()
await m.gelenEkle(depo, giris(), kim())
assert.deepEqual(depo.veri.decl.map((x) => x.sasi), ['ESKI000001', SASI])
assert.deepEqual(depo.veri.firm['ÖRNEK OTOMOTİV'].map((x) => x.sasi), ['ESKI000001', SASI])
assert.deepEqual(Object.keys(depo.veri.firm), ['ÖRNEK OTOMOTİV'])
assert.deepEqual(depo.veri.firmNames, ['ÖRNEK OTOMOTİV'])
assert.equal(depo.veri.kiymet[1].durum, 'Açık')
const cari = depo.veri.cariData['ÖRNEK OTOMOTİV'][0]
assert.deepEqual([cari.sasi, cari.tarih, cari.aciklama, cari.tur, cari.gumrukBedeli, cari.odendi], [SASI, '02.01.2027', 'BMW X5', 'alacak', 0, false])
assert.deepEqual(durum(depo), ['tamam'])
assert.equal(depo.veri._meta.device, 'v2-web')

// Yeni firma: liste, ad ve cari kart açılır; geri alınınca ad kalır
depo = dolu()
await m.gelenEkle(depo, giris({ firma: 'yeni firma' }), kim())
assert.deepEqual(depo.veri.firmNames, ['ÖRNEK OTOMOTİV', 'YENİ FİRMA'])
assert.equal(depo.veri.cariData['YENİ FİRMA'].length, 1)
await m.gelenGeriAl(depo, `k${no}`, kim())
assert.equal(depo.veri.firm['YENİ FİRMA'], undefined)
assert.equal(depo.veri.cariData['YENİ FİRMA'], undefined)
assert.deepEqual(depo.veri.firmNames, ['ÖRNEK OTOMOTİV', 'YENİ FİRMA'])

// Mükerrer şasi: Gelen, firma arşivi, Gelecek
for (const [ek, mesaj] of [
  [{ decl: [{ sasi: SASI }] }, /Gelen Araçlar/],
  [{ firm: { BASKA: [{ sasi: SASI.toLowerCase() }] } }, /BASKA firma arşivinde/],
  [{ gelecekData: [{ sasi: SASI }] }, /Gelecek Araçlar/],
]) {
  depo = sahte(ek)
  const once = kopya(depo.veri)
  await assert.rejects(m.gelenEkle(depo, giris(), kim()), mesaj)
  assert.deepEqual(depo.veri, once)
}

// Silinmiş şasi: onaysız ret, onayla eklenir, işaret kalır
depo = sahte({ kiymet: [{ sasi: 'ESKI000001' }], gelecekSilinen: { [SASI]: { silinme: 1 } } })
await assert.rejects(m.gelenEkle(depo, giris(), kim()), m.SilinmisGelen)
await m.gelenEkle(depo, giris(), kim(), true)
assert.equal(depo.veri.decl.length, 1)
assert.ok(depo.veri.gelecekSilinen[SASI])

// Firma listesi yazılamazsa araç kalır, günlük "eksik"; yine de geri alınabilir
depo = dolu()
depo.reddet = 'firm/ÖRNEK OTOMOTİV'
await assert.rejects(m.gelenEkle(depo, giris(), kim()), /tamamlanamadı/)
assert.deepEqual(durum(depo), ['eksik'])
depo.reddet = ''
await m.gelenGeriAl(depo, `k${no}`, kim())
assert.deepEqual(depo.veri.decl, [eski])

// Geri alma: arkasına araç eklenmişken de yalnız bu kayıt çıkar
depo = dolu()
const once = kopya(depo.veri)
await m.gelenEkle(depo, giris(), kim())
const id = `k${no}`
await m.gelenEkle(depo, giris({ sasi: 'SONRAKI0001' }), kim())
await m.gelenGeriAl(depo, id, kim())
assert.deepEqual(depo.veri.decl.map((x) => x.sasi), ['ESKI000001', 'SONRAKI0001'])
assert.deepEqual(depo.veri.kiymet.map((x) => x.sasi), ['ESKI000001', 'SONRAKI0001'])
assert.deepEqual(depo.veri.cariData['ÖRNEK OTOMOTİV'].map((x) => x.sasi), ['SONRAKI0001', 'ESKI000001'])
assert.deepEqual(once.decl, [eski])

// Sonradan değişen herhangi bir satır: hiçbir şey yazılmaz
for (const boz of [
  (v) => { v.decl[1].not = 'x' }, (v) => { v.firm['ÖRNEK OTOMOTİV'][1].evrak = 'Kapalı' },
  (v) => { v.kiymet[1].kiymet = '100' }, (v) => { v.cariData['ÖRNEK OTOMOTİV'][0].gumrukBedeli = 500 },
  (v) => { v.decl.splice(1, 1) },
]) {
  depo = dolu()
  await m.gelenEkle(depo, giris(), kim())
  const ekleme = `k${no}`
  boz(depo.veri)
  const hali = kopya(depo.veri)
  await assert.rejects(m.gelenGeriAl(depo, ekleme, kim()), /geri alınmadı/)
  assert.deepEqual(depo.veri, hali)
}

// Yarıda kalan geri alma: cari adımı reddedilir, ikinci deneme tamamlar
depo = dolu()
await m.gelenEkle(depo, giris(), kim())
const yarim = `k${no}`
depo.reddet = 'cariData/ÖRNEK OTOMOTİV'
await assert.rejects(m.gelenGeriAl(depo, yarim, kim()), /yarıda kaldı/)
assert.equal(depo.veri.decl.length, 2)
let gd = gunluk.gunlukDurumlari(depo.veri.v2Kayit)
assert.deepEqual([gd[yarim], gd[`k${no}`]], ['gecerli', 'yarim'])
depo.reddet = ''
await m.gelenGeriAl(depo, yarim, kim())
assert.deepEqual([depo.veri.decl, depo.veri.kiymet.length, depo.veri.cariData['ÖRNEK OTOMOTİV'].length], [[eski], 1, 1])
assert.equal(gunluk.gunlukDurumlari(depo.veri.v2Kayit)[yarim], 'geriAlindi')

// Yazılamayan firma adı: ilk yazmadan önce ret
depo = sahte({ firmNames: ['ABC A.Ş.'] })
await assert.rejects(m.gelenEkle(depo, giris({ firma: 'abc a ş' }), kim()), /firma adıyla/)

// Koruma: tam bir kayıt çıkar, gerisi aynı sırada
const uc = [{ a: 1 }, { a: 2 }, { a: 3 }]
assert.ok(m.cikarmaFarkiUygun(uc, [{ a: 1 }, { a: 3 }]))
for (const yeni of [[{ a: 1 }], uc, [{ a: 3 }, { a: 1 }], [{ a: 1 }, { a: 9 }], [...uc, { a: 4 }], null]) assert.ok(!m.cikarmaFarkiUygun(uc, yeni))
// Olmayan cari kart yalnız tek v2 satırıyla açılır
assert.ok(c.listeFarkiUygun(null, [{ v2Id: 'a' }]))
assert.ok(!c.listeFarkiUygun(null, [{ sasi: 'a' }]))
assert.ok(!c.listeFarkiUygun(null, [{ v2Id: 'a' }, { v2Id: 'b' }]))
assert.ok(gl.imza)
console.log('Gelen araç ekleme: kurallar, mükerrer şasi, geri alma ve koruma geçti.')
