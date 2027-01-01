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
console.log('GTİP önerisi: kod okuma, eşleşme, çelişki ve arama geçti.')
