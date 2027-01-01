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
const i = await yukle('gelecek-islem')
const gl = await yukle('gelecek')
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
    async islem(y, fn) {
      assert.ok(d.kayitYoluUygun(y), `yol: ${y}`)
      fn(null)
      const s = fn(kopya(oku(y)))
      if (s === undefined || s === null) return false
      const p = y.split('/')
      const son = p.pop()
      p.reduce((x, k) => (x[k] ??= {}), veri)[son] = kopya(s)
      return true
    },
    async guncelle(yama) {
      for (const [y, v] of Object.entries(yama)) {
        assert.ok(d.yamaYoluUygun(y), `yol: ${y}`)
        const p = y.split('/')
        const son = p.pop()
        const ust = p.reduce((x, k) => (x[k] ??= {}), veri)
        if (v === null) delete ust[son]
        else ust[son] = kopya(v)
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
assert.ok(m.gelecekFarkiUygun([eski], []), 'tek (portal) kaydı silinebilir')
assert.ok(!m.gelecekFarkiUygun([eski, satir], []), 'toplu silme yok')
assert.ok(!m.gelecekFarkiUygun([eski], [eski]))
assert.ok(!m.gelecekFarkiUygun([satir, eski], [{ ...eski, marka: 'X' }]))
assert.ok(m.gelecekFarkiUygun([satir, eski], [satir, { ...eski, marka: 'X' }]))
assert.ok(m.gelecekFarkiUygun([satir, eski], [eski]))

// Geri alma
depo = sahte({ gelecekData: [eski] })
const k1 = kim()
await m.gelecekEkle(depo, giris(), 'v2-f', k1)
assert.deepEqual(d.sonradanDegisen({ sasi: SASI }, Object.values(depo.veri.v2Kayit)), [])
await i.gelecekGeriAl(depo, k1.kayitNo, kim())
assert.deepEqual(depo.veri.gelecekData, [eski])
assert.deepEqual(durumlar(depo), ['tamam', 'tamam'])
assert.deepEqual(d.sonradanDegisen({ sasi: SASI }, Object.values(depo.veri.v2Kayit)), [])
const k2 = kim()
await m.gelecekEkle(depo, giris(), 'v2-g', k2)
depo.veri.gelecekData[0].durum = 'TIRDA'
await assert.rejects(i.gelecekGeriAl(depo, k2.kayitNo, kim()), /geri alınmadı/)
assert.equal(depo.veri.gelecekData.length, 2)
// Düzenle, durum, sil, aktar ve geri alma
const portal = { firma: 'F A', marka: 'Audi', model: 'a4', sasi: 'TESTPORTAL000001', fatura: 'belirsiz 12', tahminiGelis: 'yakında', durum: 'GELİYOR', taslak: true,
  eklenmeTarihi: '01.12.2026', tseSablon: { 'tse-a': '1' }, evrakLink: 'https://example.com/k' }
const sasisiz = { firma: 'F A', marka: 'VW', model: 'GOLF', durum: 'YOLDA' }
const taban = () => sahte({ gelecekData: kopya([portal, sasisiz]), decl: [{ sasi: 'TESTGELEN0000001' }], firm: { 'F A': [{ sasi: 'TESTARSIV0000001' }] }, firmNames: ['F A'] })
const girisi = (ek) => ({ ...i.kayittanGiris(portal), ...ek })

depo = taban()
const e1 = kim()
await i.gelecekDuzenle(depo, portal, girisi({ renk: 'siyah' }), e1, ['F A'])
const duz = depo.veri.gelecekData[0]
assert.deepEqual([duz.renk, duz.marka, duz.fatura, duz.tahminiGelis, duz.durum, duz.eklenmeTarihi, duz.taslak], ['SIYAH', 'Audi', 'belirsiz 12', 'yakında', 'GELİYOR', '01.12.2026', undefined])
assert.deepEqual([duz.tseSablon, duz.evrakLink], [portal.tseSablon, portal.evrakLink])
assert.deepEqual(depo.veri.gelecekData[1], sasisiz)
await i.gelecekGeriAl(depo, e1.kayitNo, kim())
assert.deepEqual(depo.veri.gelecekData[0], portal)
await assert.rejects(i.gelecekDuzenle(depo, portal, girisi({ sasi: 'testgelen0000001' }), kim()), /Gelen Araçlar/)
await assert.rejects(i.gelecekDuzenle(depo, portal, girisi({ marka: '' }), kim()), /zorunlu/)
await assert.rejects(i.gelecekDuzenle(depo, { ...portal, model: 'eski hali' }, girisi({ renk: 'x' }), kim()), /değişmiş/)
depo.araya = () => (depo.veri.gelecekData[0].not = 'ajan yazdı')
await assert.rejects(i.gelecekDuzenle(depo, portal, girisi({ renk: 'x' }), kim()), /değişmiş/)
assert.equal(depo.veri.gelecekData[0].renk, undefined)

depo = taban()
const d1 = kim()
await i.gelecekDurumDegistir(depo, sasisiz, 'GÜMRÜKTE', d1)
assert.deepEqual(depo.veri.gelecekData[1], { ...sasisiz, durum: 'GÜMRÜKTE' })
await i.gelecekGeriAl(depo, d1.kayitNo, kim())
assert.deepEqual(depo.veri.gelecekData[1], sasisiz)
assert.deepEqual(['YÜKLENDI', 'TIRDA', 'YOLDA', 'GÜMRÜKTE', '?'].map(i.sonrakiDurum), ['TIRDA', 'YOLDA', 'GÜMRÜKTE', null, null])

const S = portal.sasi
depo = taban()
const s1 = kim()
await i.gelecekSil(depo, portal, s1)
assert.deepEqual(depo.veri.gelecekData, [sasisiz])
assert.equal(depo.veri.gelecekSilinen[S].cihaz, 'v2-web')
await assert.rejects(m.gelecekEkle(depo, giris({ sasi: S }), 'v2-s', kim()), /silinmiş/)
await i.gelecekGeriAl(depo, s1.kayitNo, kim())
assert.deepEqual(depo.veri.gelecekData, [portal, sasisiz])
assert.equal(depo.veri.gelecekSilinen?.[S] ?? null, null)
// Silinmiş şasiyi onayla yeniden ekleme; geri alınca işaret de döner
await i.gelecekSil(depo, portal, kim())
const y1 = kim()
await m.gelecekEkle(depo, giris({ sasi: S }), 'v2-t', y1, [], true)
assert.equal(depo.veri.gelecekSilinen?.[S] ?? null, null)
await i.gelecekGeriAl(depo, y1.kayitNo, kim())
assert.ok(depo.veri.gelecekSilinen[S])
// Araya değişiklik girerse silinmez ve işaret kalmaz
depo = taban()
depo.araya = () => (depo.veri.gelecekData[0].not = 'ajan yazdı')
await assert.rejects(i.gelecekSil(depo, portal, kim()), /değişmiş/)
assert.equal(depo.veri.gelecekData.length, 2)
assert.equal(depo.veri.gelecekSilinen?.[S] ?? null, null)
// Son kayıt ve şasisiz kayıt
depo = sahte({ gelecekData: [sasisiz] })
await i.gelecekSil(depo, sasisiz, kim())
assert.deepEqual([depo.veri.gelecekData, depo.veri.gelecekSilinen], [[], undefined])

const hazir = { ...portal, durum: 'GÜMRÜKTE', fatura: 10 }
const aktarTabani = () => { const x = taban(); x.veri.gelecekData[0] = kopya(hazir); return x }
depo = aktarTabani()
const a1 = kim()
await i.gelecekAktar(depo, hazir, a1)
assert.deepEqual(depo.veri.gelecekData, [sasisiz])
assert.deepEqual([depo.veri.decl['1'].sasi, depo.veri.decl['1'].evrak, depo.veri.decl['1'].tarih, depo.veri.decl['0'].sasi], [S, 'Açık', '05.01.2027', 'TESTGELEN0000001'])
assert.equal(depo.veri.firm['F A']['1'].sasi, S)
assert.equal(depo.veri.v2Kayit[a1.kayitNo].durum, 'tamam')
await assert.rejects(i.gelecekGeriAl(depo, a1.kayitNo, kim()), /geri alınamaz/)
assert.deepEqual(d.sonradanDegisen({ sasi: S }, Object.values(depo.veri.v2Kayit)), [])
assert.ok(i.aktarmaHatasi(portal) && i.aktarmaHatasi({ ...hazir, sasi: '' }) && i.aktarmaHatasi({ ...hazir, firma: 'A.B' }))
await assert.rejects(i.gelecekAktar(sahte({ gelecekData: [hazir], decl: [{ sasi: S }] }), hazir, kim()), /zaten/)
await assert.rejects(i.gelecekAktar(sahte({ gelecekData: [hazir], firm: { 'F A': [{ sasi: S }] } }), hazir, kim()), /arşivinde/)
depo = aktarTabani()
const yeniFirma = { ...hazir, firma: 'YENİ FİRMA' }
depo.veri.gelecekData[0] = kopya(yeniFirma)
await i.gelecekAktar(depo, yeniFirma, kim())
assert.deepEqual([depo.veri.firm['YENİ FİRMA']['0'].sasi, depo.veri.firmNames['1']], [S, 'YENİ FİRMA'])
// Harf farkı olan firma adı kayıtlı firmaya yazılır
depo = aktarTabani()
const kucuk = { ...hazir, firma: 'f a' }
depo.veri.gelecekData[0] = kopya(kucuk)
await i.gelecekAktar(depo, kucuk, kim())
assert.deepEqual([depo.veri.decl['1'].firma, depo.veri.firm['F A']['1'].sasi, depo.veri.firm['f a'], depo.veri.firmNames], ['F A', S, undefined, ['F A']])
// Yazılmış ama yanıtı kaybolmuş deneme başarı sayılır
depo = aktarTabani()
const asil3 = depo.islem
depo.islem = async (y, fn) => { const s = await asil3(y, fn); if (y.startsWith('decl/')) throw new Error('ağ'); return s }
const a3 = kim()
await i.gelecekAktar(depo, hazir, a3)
assert.deepEqual([depo.veri.v2Kayit[a3.kayitNo].durum, Object.keys(depo.veri.decl).length], ['tamam', 2])
// Dolu sıraya yazılmaz; yarıda kalırsa kayıt kaybolmaz
depo = aktarTabani()
let ilk = true
const asil = depo.islem
depo.islem = async (y, fn) => {
  if (ilk && y === 'decl/1') { ilk = false; depo.veri.decl[1] = { sasi: 'BASKASI000000001' } }
  return asil(y, fn)
}
await i.gelecekAktar(depo, hazir, kim())
assert.deepEqual([depo.veri.decl[1].sasi, depo.veri.decl['2'].sasi], ['BASKASI000000001', S])
depo = aktarTabani()
const asil2 = depo.islem
depo.islem = async (y, fn) => (y.startsWith('firm/') ? false : asil2(y, fn))
const a2 = kim()
await assert.rejects(i.gelecekAktar(depo, hazir, a2), /tamamlanamadı/)
assert.deepEqual([depo.veri.decl['1'].sasi, depo.veri.v2Kayit[a2.kayitNo].durum], [S, 'eksik'])

// islem alanı olmayan eski günlük satırı ekleme sayılır
depo = sahte({ gelecekData: [satir], v2Kayit: { es: { sasi: SASI, t: 1, kim: 'x', durum: 'tamam', degisen: [{ yol: 'gelecekEkle', eski: null, yeni: 'x' }], gelecek: { satir } } } })
await i.gelecekGeriAl(depo, 'es', kim())
assert.deepEqual(depo.veri.gelecekData, [])

// Kimlik sıraya bağlı değil
const idler = (l) => gl.gelecekSatirlari(l, {}, [], new Date(2027, 0, 5)).map((x) => x.id)
assert.deepEqual(idler([satir, portal, sasisiz]).slice(1), idler([portal, sasisiz]))
assert.equal(new Set(idler([sasisiz, sasisiz])).size, 2)
console.log('Gelecek araç işlemleri: düzenleme, durum, silme, aktarım ve geri alma geçti.')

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
