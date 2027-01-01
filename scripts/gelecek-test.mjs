// Gelecek araç ekleme/geri alma kurallarını sahte bir depoda sınar; Firebase'e bağlanmaz.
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
const m = await yukle('gelecek-ekle')
const d = await yukle('duzenle')

const kopya = (x) => (x === undefined || x === null ? null : JSON.parse(JSON.stringify(x)))
function sahte(veri) {
  const oku = (y) => y.split('/').reduce((x, k) => x?.[k], veri) ?? null
  const depo = {
    veri, araya: null,
    oku: async (y) => kopya(oku(y)),
    async gelecekIslem(fn) {
      depo.araya?.()
      depo.araya = null
      // Gerçek SDK: ilk çağrı boş önbellekle olabilir; sunucuda veri varsa yeniden çağrılır.
      let s = fn(null)
      if (veri.gelecekData) s = fn(kopya(veri.gelecekData))
      if (s === undefined || s === null) return false
      assert.ok(m.gelecekFarkiUygun(veri.gelecekData, s), 'fark denetimi')
      veri.gelecekData = kopya(s)
      return true
    },
    async guncelle(yama) {
      for (const [y, v] of Object.entries(yama)) {
        assert.ok(d.yamaYoluUygun(y), `yol: ${y}`)
        const p = y.split('/')
        const son = p.pop()
        p.reduce((x, k) => (x[k] ??= {}), veri)[son] = kopya(v)
      }
    },
  }
  return depo
}
let no = 0
const kim = () => ({ kim: 'sinama', simdi: new Date(2027, 0, 5).getTime() + ++no, kayitNo: `k${no}` })
const SASI = 'TESTGELECEK000001'
const giris = (ek = {}) => ({ ...m.bosGiris(new Date(2027, 0, 5)), firma: 'F.A  LTD', marka: 'bmw', model: '320i', sasi: SASI, fatura: '45.000,50', tahminiGelis: '2027-02-03', ...ek })
const durumlar = (depo) => Object.values(depo.veri.v2Kayit ?? {}).map((k) => k.durum)

const satir = m.kayitKur(giris(), 'v2-1', new Date(2027, 0, 5))
assert.deepEqual(
  [satir.firma, satir.marka, satir.model, satir.yil, satir.durum, satir.fatura, satir.tahminiGelis, satir.eklenmeTarihi, satir.cikisUlke],
  ['F A LTD', 'BMW', '320I', '2027', 'YÜKLENDI', 45000.5, '03.02.2027', '05.01.2027', 'Almanya'],
)
assert.ok(!('taslak' in satir) && Object.values(satir).every((x) => x !== undefined && !Number.isNaN(x)))
assert.deepEqual(['', '45000', '45000,5', '45000.50', '1.250.000', 'abc', '1,000.00'].map(m.faturaOku), [0, 45000, 45000.5, 45000.5, 1250000, null, null])
assert.ok(m.girisHatasi(giris({ marka: ' ' })) && m.girisHatasi(giris({ firma: '..' })) && m.girisHatasi(giris({ sasi: '12' })))
assert.equal(m.girisHatasi(giris({ sasi: '' })), null)

// Küçük harf ya da İ/I farkı ikinci firma açmaz; kayıtlı ad aynen kullanılır.
const FIRMALAR = ['FF OTOMOTİV', 'Deneme Motors', 'KARABAYIR']
assert.deepEqual(['ff otomotiv', 'FF OTOMOTIV', 'deneme motors', 'karabayir'].map((x) => m.firmaCoz(x, FIRMALAR).ad), ['FF OTOMOTİV', 'FF OTOMOTİV', 'Deneme Motors', 'KARABAYIR'])
assert.deepEqual(m.firmaCoz('yeni firma', FIRMALAR), { ad: 'YENİ FİRMA', yeni: true })
assert.equal(m.firmaCoz('ABI', ['ABİ', 'ABI']).ad, 'ABI')
assert.equal(m.kayitKur(giris({ firma: 'ff otomotiv', marka: 'audi' }), 'v2-x', new Date(2027, 0, 5), FIRMALAR).firma, 'FF OTOMOTİV')

const eski = { sasi: 'TESTGELECEK000009', marka: 'AUDI', durum: 'YOLDA' }
for (const liste of [undefined, [eski], { 0: eski, 2: { ...eski, sasi: 'X2' } }]) {
  const depo = sahte({ gelecekData: kopya(liste) ?? undefined })
  await m.gelecekEkle(depo, giris(), 'v2-a', kim())
  assert.equal(depo.veri.gelecekData[0].sasi, SASI)
  assert.equal(depo.veri.gelecekData.length, Object.keys(liste ?? {}).length + 1)
  assert.deepEqual(durumlar(depo), ['tamam'])
  assert.equal(depo.veri._meta.device, 'v2-web')
}
// Çakışmalar: araya giren aynı şasi, gelen araç, silinmiş şasi, aynı v2Id
let depo = sahte({ gelecekData: [eski] })
depo.araya = () => depo.veri.gelecekData.push({ sasi: SASI.toLowerCase(), marka: 'BMW' })
await assert.rejects(m.gelecekEkle(depo, giris(), 'v2-b', kim()), /zaten var/)
assert.equal(depo.veri.gelecekData.length, 2)
assert.deepEqual(durumlar(depo), ['iptal'])
await assert.rejects(m.gelecekEkle(sahte({ decl: [{ sasi: SASI }] }), giris(), 'v2-c', kim()), /Gelen Araçlar/)
await assert.rejects(m.gelecekEkle(sahte({ gelecekSilinen: { [SASI]: { silinme: 1 } } }), giris(), 'v2-d', kim()), /silinmiş/)
depo = sahte({})
await m.gelecekEkle(depo, giris({ sasi: '' }), 'v2-e', kim())
await assert.rejects(m.gelecekEkle(depo, giris({ sasi: '' }), 'v2-e', kim()), /zaten eklenmiş/)
assert.equal(depo.veri.gelecekData.length, 1)

depo = sahte({ gelecekData: [{ sasi: SASI }] })
await assert.rejects(m.gelecekEkle(depo, giris(), 'v2-h', kim()), /zaten var/)
assert.equal(depo.veri.v2Kayit, undefined, 'bilinen çakışma günlüğe düşmez')

// Fark denetimi başka kayda dokunmaya izin vermez
assert.ok(!m.gelecekFarkiUygun([eski], [satir, { ...eski, marka: 'X' }]))
assert.ok(!m.gelecekFarkiUygun([eski], [satir, satir, eski]))
assert.ok(!m.gelecekFarkiUygun([eski], []), 'v2 dışı kayıt silinemez')
assert.ok(!m.gelecekFarkiUygun([satir, eski], [{ ...eski, marka: 'X' }]))
assert.ok(m.gelecekFarkiUygun([satir, eski], [eski]))

// Geri alma
depo = sahte({ gelecekData: [eski] })
const k1 = kim()
await m.gelecekEkle(depo, giris(), 'v2-f', k1)
assert.deepEqual(d.sonradanDegisen({ sasi: SASI }, Object.values(depo.veri.v2Kayit)), [])
await m.gelecekGeriAl(depo, k1.kayitNo, kim())
assert.deepEqual(depo.veri.gelecekData, [eski])
assert.deepEqual(durumlar(depo), ['tamam', 'tamam'])
assert.deepEqual(d.sonradanDegisen({ sasi: SASI }, Object.values(depo.veri.v2Kayit)), [])
const k2 = kim()
await m.gelecekEkle(depo, giris(), 'v2-g', k2)
depo.veri.gelecekData[0].durum = 'TIRDA'
await assert.rejects(m.gelecekGeriAl(depo, k2.kayitNo, kim()), /geri alınmadı/)
assert.equal(depo.veri.gelecekData.length, 2)
// Öneri listeleri
const o = await yukle('oneriler')
const markalar = o.sayilanAdaylar(['AUDI', 'BMW', 'MINI', 'ŠKODA', 'MERCEDES-BENZ'], ['bmw', 'BMW', 'mini', 'Yeni Marka', '-', '', undefined])
const ara = (l, q) => o.oneriler(l, q).map((x) => x.deger)
assert.deepEqual(ara(markalar, 'mini'), ['MINI'])
assert.deepEqual(ara(markalar, 'skoda'), ['ŠKODA'])
assert.deepEqual(ara(markalar, '').slice(0, 3), ['BMW', 'MINI', 'YENI MARKA'])
assert.deepEqual(ara(markalar, 'm').slice(0, 2), ['MINI', 'MERCEDES-BENZ'])
assert.deepEqual(ara(o.sayilanAdaylar(['FF OTOMOTİV', 'KARABAYIR'], []), 'otomotiv'), ['FF OTOMOTİV'])
assert.equal(o.oneriler(o.sayilanAdaylar(Array.from({ length: 80 }, (_, i) => `M${i}`), []), 'm').length, 30)
const gonderen = o.gondericiAdaylari(
  [{ id: '21DE000666122', ad: 'AG AUTOMOBILE' }, { id: '21DE000612631', ad: 'PARK4U' }, { id: '21DB000675000', ad: 'PARK4U' }, { id: '', ad: '---' }, null],
  ['21DE000666122 - AG AUTOMOBILE', 'ag automobile', 'Kodsuz GmbH', 'KODSUZ GMBH', '25DE000000001 - YENİ FİRMA', '-', undefined],
)
assert.deepEqual(gonderen.map((x) => `${x.deger}:${x.sayi}`).sort(), [
  '21DB000675000 - PARK4U:0', '21DE000612631 - PARK4U:0', '21DE000666122 - AG AUTOMOBILE:2', '25DE000000001 - YENİ FİRMA:1', 'Kodsuz GmbH:2',
])
const iki = o.sayilanAdaylar(['ŞAMNU GT', 'SAMNU GT'], ['SAMNU GT', 'SAMNU GT', 'ŞAMNU GT'])
assert.deepEqual(o.oneriler(iki, 'samnu').map((x) => `${x.deger}:${x.sayi}`), ['SAMNU GT:2', 'ŞAMNU GT:1'])
const { readFileSync } = await import('node:fs')
const tse = JSON.parse(readFileSync(new URL('../src/data/tse-markalar.json', import.meta.url), 'utf8'))
assert.equal(o.sayilanAdaylar(tse, []).length, new Set(tse).size)
assert.deepEqual(ara(o.gondericiAdaylari([{ id: '21DE000666122', ad: 'DUZELTILMIS AD' }, { id: '21DE000666122', ad: 'ESKI AD' }], []), ''), ['21DE000666122 - DUZELTILMIS AD'])
// Listede olmayan marka ve gönderici aynen (portal gibi büyük harf marka) kaydedilir
const serbest = m.kayitKur(giris({ marka: 'listede yok', gonderici: 'Elle Yazilan Ltd' }), 'v2-y', new Date(2027, 0, 5))
assert.deepEqual([serbest.marka, serbest.gonderici], ['LISTEDE YOK', 'Elle Yazilan Ltd'])
console.log('Öneri listeleri: arama, sıralama, gönderici biçimi ve serbest yazım geçti.')

console.log('Gelecek araç kuralları: alanlar, çakışma, fark denetimi ve geri alma geçti.')
