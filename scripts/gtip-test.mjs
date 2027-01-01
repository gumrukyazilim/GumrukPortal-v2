import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const paket = await rolldown({ input: yol('../src/lib/gtip-oneri.ts'), resolve: { alias: { '@': yol('../src') } } })
await paket.write({ file: yol('../node_modules/.tmp/test-gtip.mjs'), format: 'esm' })
const m = await import(new URL('../node_modules/.tmp/test-gtip.mjs', import.meta.url).href)

const A = '8703.23.19.90.00'
const B = '8703.60.10.00.00'
assert.equal(m.gtipRakam('870323199000'), '870323199000')
assert.equal(m.gtipRakam(A), '870323199000')
assert.equal(m.gtipRakam(`${A} - 1600-2000 cm³`), '870323199000')
for (const x of ['8703.23', '87032319', '', null, 'GTİP 870323199000', '8703231990001']) assert.equal(m.gtipRakam(x), '', String(x))
assert.equal(m.gtipYaz('870323199000'), A)

const k = (ek) => ({ marka: 'BMW', model: 'X5 xDrive50e', gtip: A, ...ek })
// Tek kod: üç farklı yazım aynı sayılır
let o = m.gtipOnerisi([k(), k({ gtip: '870323199000' }), k({ gtip: '', tseSablon: { 'tse-gtipNo': A } })], 'bmw', 'X5 XDRIVE50E')
assert.equal(o.oto.kod, A)
assert.match(o.oto.ipucu, /3 kayıttan/)
assert.equal(o.uyari, '')
// Kaydın asıl GTİP'i şablondakinden önce gelir
assert.equal(m.gtipOnerisi([k({ tseSablon: { 'tse-gtipNo': B } })], 'BMW', 'X5 xDrive50e').oto.kod, A)
// Çelişki: doldurulmaz, model kodları en başta ve sık olan ilk
o = m.gtipOnerisi([{ marka: 'AUDI', model: 'A4', gtip: '870380109000' }, k({ gtip: B }), k(), k()], 'BMW', 'X5 xDrive50e')
assert.equal(o.oto, null)
assert.match(o.uyari, /2 farklı/)
assert.deepEqual(o.adaylar.map((a) => a.deger), [A, B, '8703.80.10.90.00'])
// Model boşsa ya da başka modelse doldurulmaz
assert.equal(m.gtipOnerisi([k()], 'BMW', '').oto, null)
assert.equal(m.gtipOnerisi([k()], 'BMW', 'X3').oto, null)
assert.equal(m.gtipOnerisi([k()], 'BMW', 'X3').adaylar.length, 1)
// Aynı şasi bir kez
assert.match(m.gtipOnerisi([k({ sasi: 'AAA111' }), k({ sasi: 'aaa111' })], 'BMW', 'X5 xDrive50e').oto.ipucu, /1 kayıttan/)
// Yakıtla çelişen kod otomatik gelmez
o = m.gtipOnerisi([k({ tseSablon: { 'tse-yakitTuru': 'Elektrik' } })], 'BMW', 'X5 xDrive50e')
assert.equal(o.oto, null)
assert.match(o.uyari, /yakıt/)
assert.equal(o.adaylar.length, 1)
// Aracın kendi şablonu önceliklidir; marka/model değiştirilince geçersiz olur
const kendi = { marka: 'BMW', model: 'X5 xDrive50e', tseSablon: { 'tse-gtipNo': B } }
assert.equal(m.gtipOnerisi([k(), k()], 'BMW', 'X5 xDrive50e', kendi).oto.kod, B)
assert.equal(m.gtipOnerisi([k(), k()], 'BMW', 'X5 xDrive50e', kendi).adaylar[0].deger, B)
assert.equal(m.gtipOnerisi([k()], 'AUDI', 'A4', kendi).oto, null)
// Şablon kodu farklı kayıtları gizlemez; yakıtla çelişirse dolmaz ama listede ilk sıradadır
assert.match(m.gtipOnerisi([k()], 'BMW', 'X5 xDrive50e', kendi).oto.ipucu, /farklı GTİP/)
assert.doesNotMatch(m.gtipOnerisi([k({ gtip: B })], 'BMW', 'X5 xDrive50e', kendi).oto.ipucu, /farklı/)
o = m.gtipOnerisi([], 'BMW', 'X5 xDrive50e', { ...kendi, tseSablon: { 'tse-gtipNo': A, 'tse-yakitTuru': 'Elektrik' } })
assert.equal(o.oto, null)
assert.match(o.uyari, /yakıt/)
assert.equal(o.adaylar[0].deger, A)
// Arama: noktasız yazım bulunur; tam kod yazılıysa hepsi görünür
const liste = [{ deger: A, sayi: 1 }, { deger: B, sayi: 1 }]
assert.deepEqual(m.gtipAra(liste, '870323').map((a) => a.deger), [A])
assert.deepEqual(m.gtipAra(liste, '8703 60').map((a) => a.deger), [B])
assert.equal(m.gtipAra(liste, '').length, 2)
assert.equal(m.gtipAra(liste, A).length, 2)
assert.equal(m.gtipAra(liste, '870323199000').length, 2)
assert.equal(m.gtipAra(liste, `${A} - açıklama`).length, 2)
assert.equal(m.gtipAra(liste, 'abc').length, 0)
// Tarife tablosu: başlıklar seçilemez, yarım açıklama başlıkla tamamlanır
const tarife = m.tarifeHazirla([
  { gtip: '87.03', tanim: 'Binek otomobilleri' },
  { gtip: '8703.60', tanim: '- Hem içten yanmalı hem elektrikli:' },
  { gtip: '8703.60.10.00.00', tanim: 'şarj edilenler) - - Yeni olanlar' },
  { gtip: '8703.23.19.90.00', tanim: '- - - Diğerleri: 1500-1600' },
  { gtip: '8701.10.00.00.00', tanim: 'Traktörler' },
])
assert.equal(tarife.size, 3)
// Gerçek tablodaki kayma: parantezli parça önceki satıra aittir
const kaymis = m.tarifeHazirla([
  { gtip: '8703.50.00.00.00', tanim: 'bağlanarak şarj edilenler hariç) - Diğer taşıtlar (Hem sıkıştırma ateşlemeli motorlu' },
  { gtip: '8703.60', tanim: '(Harici bir güç kaynağına bağlanarak şarj edilenler hariç) - Diğer taşıtlar (Hem kıvılcım ateşlemeli hem de' },
  { gtip: '8703.60.10.00.00', tanim: 'bağlanarak şarj edilenler) - - Yeni olanlar' },
  { gtip: '8703.60.90.00.00', tanim: 'bağlanarak şarj edilenler) - - Kullanılmış olanlar' },
  { gtip: '8703.40', tanim: '- Diğer taşıtlar (Hem kıvılcım ateşlemeli hem de' },
  { gtip: '8703.40.10.00.00', tanim: 'bağlanarak şarj edilenler hariç) - - Yeni olanlar' },
])
assert.equal(kaymis.get('870360100000'), 'Diğer taşıtlar (Hem kıvılcım ateşlemeli hem de bağlanarak şarj edilenler) › Yeni olanlar')
assert.doesNotMatch(kaymis.get('870360900000'), /hariç/)
assert.match(kaymis.get('870340100000'), /hariç\) › Yeni olanlar/)
assert.equal(kaymis.get('870350000000'), '', 'kaynakta eksik kalan metin gösterilmez')
assert.equal(m.tarifeHazirla([{ gtip: '8703.23.19.11.00', tanim: '- Diğerleri : - - Binek:' }]).get('870323191100'), 'Diğerleri › Binek › Yeni olanlar')
assert.equal(tarife.get('870360100000'), 'Hem içten yanmalı hem elektrikli › Yeni olanlar')
assert.equal(tarife.get('870323199000'), 'Diğerleri: 1500-1600 › Yeni olanlar')
// Yeni/kullanılmış kod yapısından gelir; tire düzeyi önceki grubun başlığını ayıklar
const duzey = m.tarifeHazirla([
  { gtip: '8703.23.19.11.00', tanim: '- - - - - Binek otomobilleri: - - - - - - 1500-1600 cm3' },
  { gtip: '8703.23.90.11.00', tanim: '- - - - Binek otomobilleri : - - - - - 1500-1600 cm3' },
  { gtip: '8703.80.10.00.29', tanim: '- - - Binek otomobilleri: - - - - Diğerleri' },
  { gtip: '8703.80.10.00.39', tanim: '- - - Binek otomobilleri: - - - Diğerleri' },
  { gtip: '8703.80.90.00.00', tanim: '- - - Binek otomobilleri: - - Kullanılmış olanlar' },
])
assert.equal(duzey.get('870323191100'), 'Binek otomobilleri › 1500-1600 cm3 › Yeni olanlar')
assert.equal(duzey.get('870323901100'), 'Binek otomobilleri › 1500-1600 cm3 › Kullanılmış olanlar')
assert.equal(duzey.get('870380100029'), 'Binek otomobilleri › Diğerleri › Yeni olanlar')
assert.equal(duzey.get('870380100039'), 'Diğerleri › Yeni olanlar')
assert.equal(duzey.get('870380900000'), 'Kullanılmış olanlar')
// Tarife hiçbir zaman otomatik doldurmaz ve geçmişin sırasını değiştirmez; aynı kod tek satır
assert.equal(m.gtipOnerisi([], 'BMW', 'X5', undefined, tarife).oto, null)
const yalin = m.gtipOnerisi([k(), k({ gtip: B })], 'BMW', 'X5 xDrive50e')
o = m.gtipOnerisi([k(), k({ gtip: B })], 'BMW', 'X5 xDrive50e', undefined, tarife)
assert.deepEqual([o.oto, o.uyari], [yalin.oto, yalin.uyari])
assert.deepEqual(o.adaylar.map((a) => a.deger), [A, B, '8701.10.00.00.00'])
assert.deepEqual(o.adaylar.map((a) => !!a.yalnizTarife), [false, false, true])
assert.match(o.adaylar[1].ek, /^Yeni olanlar — /)
assert.equal(new Set(o.adaylar.map((a) => a.deger)).size, o.adaylar.length)
// Arama: boşken yalnız geçmiş; kodda baştan, metinde açıklamadan
assert.deepEqual(m.gtipAra(o.adaylar, '').map((a) => a.deger), [A, B])
assert.deepEqual(m.gtipAra(o.adaylar, A).map((a) => a.deger), [A, B])
assert.deepEqual(m.gtipAra(o.adaylar, '8701').map((a) => a.deger), ['8701.10.00.00.00'])
assert.deepEqual(m.gtipAra(o.adaylar, '0110').map((a) => a.deger), [], 'tablo kodu ortadan aranmaz')
assert.deepEqual(m.gtipAra(o.adaylar, 'traktor').map((a) => a.deger), ['8701.10.00.00.00'])
assert.deepEqual(m.gtipAra(o.adaylar, 'elektrikli').map((a) => a.deger), [B])
// Beyanname kartı notu: değer, kopya ve eksik listesi tarifeden etkilenmez
const kartPaketi = await rolldown({ input: yol('../src/lib/beyanname-karti.ts'), resolve: { alias: { '@': yol('../src') } } })
await kartPaketi.write({ file: yol('../node_modules/.tmp/test-kart.mjs'), format: 'esm' })
const bk = await import(new URL('../node_modules/.tmp/test-kart.mjs', import.meta.url).href)
const kartTarifesi = m.tarifeHazirla([
  { gtip: '8703.40.90.00.00', tanim: 'bağlanarak şarj edilenler hariç) - - Kullanılmış olanlar' },
  { gtip: '8703.50.00.00.00', tanim: 'bağlanarak şarj edilenler hariç) - Diğer taşıtlar (Hem sıkıştırma ateşlemeli motorlu' },
  { gtip: '8703.60', tanim: '(Harici bir güç kaynağına bağlanarak şarj edilenler hariç) - Diğer taşıtlar (Hem kıvılcım ateşlemeli hem de' },
  { gtip: '8703.60.10.00.00', tanim: 'bağlanarak şarj edilenler) - - Yeni olanlar' },
])
const gtipAlani = (gtip, tarife) => {
  const kart = bk.beyannameKarti({ gtip, marka: 'BMW' }, { tarife })
  return { kart, a: kart.bolumler[1].alanlar.find((x) => x.ad === 'GTİP Kodu') }
}
const durumlar = [
  ['8703.60.10.00.00', kartTarifesi, /bağlanarak şarj edilenler\) › Yeni olanlar$/, false],
  ['870350000000', kartTarifesi, /^Açıklaması eksik$/, false],
  ['9999.99.99.99.99', kartTarifesi, /^Tarife tablosunda yok$/, true],
  ['', kartTarifesi, /^GTİP girilmemiş$/, false],
  ['8703.60', kartTarifesi, /^GTİP 12 hane değil$/, true],
  ['8703.60.10.00.00', new Map(), /^Tarife tablosu okunamadı$/, false],
]
for (const [gtip, tablo, not, uyari] of durumlar) {
  const yalin = gtipAlani(gtip)
  const notlu = gtipAlani(gtip, tablo)
  assert.equal(yalin.a.not, undefined, 'tablo yüklenirken not yok')
  assert.match(notlu.a.not, not, gtip)
  assert.equal(!!notlu.a.uyari, uyari, gtip)
  assert.deepEqual([notlu.a.deger, notlu.a.kopya, notlu.a.eksik, notlu.kart.eksikler], [yalin.a.deger, yalin.a.kopya, yalin.a.eksik, yalin.kart.eksikler])
  assert.equal(bk.kartMetni(notlu.kart), bk.kartMetni(yalin.kart), 'açıklama kopyalanan metne girmez')
}
assert.doesNotMatch(gtipAlani('8703.60.10.00.00', kartTarifesi).a.not, /hariç/)
console.log('GTİP önerisi: kod okuma, eşleşme, çelişki ve arama geçti.')
