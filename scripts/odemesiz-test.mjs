// Ödemesiz çıkış raporu kuralları, uydurma kayıtlarla sınanır.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const paket = await rolldown({ input: fileURLToPath(new URL('../src/lib/odemesiz-cikis.ts', import.meta.url)) })
const { output } = await paket.generate({ format: 'esm' })
const hedef = new URL('../node_modules/.tmp/odemesiz-cikis.mjs', import.meta.url)
mkdirSync(new URL('.', hedef), { recursive: true })
writeFileSync(hedef, output[0].code)
const { odemesizCikisRaporu: rapor } = await import(hedef.href)

const arac = (sasi, acik, firma = 'F A') => ({ acik, arac: { sasi, firma, marka: 'M', kapanisTarih: acik ? '' : '01.12.2026' } })
const araclar = [arac('KAPALI1', false), arac('KAPALI2', false), arac('ACIK1', true)]
const borc = (sasi, ek = {}) => ({ sasi, tarih: '01.12.2026', gumrukBedeli: 500, ...ek })
const r = (liste, f) => rapor({ 'F A': liste }, araclar, f)
let n = 0
const sina = (ad, fn) => { try { fn(); n++ } catch (e) { console.error(`KALDI: ${ad}`); throw e } }

sina('kapalı ve ödenmemiş araç listelenir', () => assert.deepEqual([r([borc('KAPALI1')]).aracSayisi, r([borc('KAPALI1')]).toplam.g], [1, 500]))
sina('ödenen, tahsilat ve açık araç listelenmez', () => {
  const x = r([borc('KAPALI1', { odendi: true }), borc('KAPALI2', { isTahsilat: true }), borc('ACIK1')])
  assert.deepEqual([x.kesin.length, x.belirsiz.length], [0, 0])
})
sina('gümrük ve TSE satırı tek araçta toplanır', () => {
  const x = r([borc('KAPALI1'), borc('KAPALI1', { gumrukBedeli: 0, tseBedeli: 900 })])
  assert.deepEqual([x.kesin.length, x.toplam], [1, { g: 500, t: 900 }])
})
sina('belirsiz kayıtlar toplama girmez', () => {
  const x = r([borc(''), borc('YOK'), borc('ACIK1', { isCikti: true }), borc('KAPALI1, KAPALI2', { isCikti: true }), borc('KAPALI2', { gumrukBedeli: 0 })])
  assert.deepEqual([x.kesin.length, x.belirsiz.length, x.toplam], [0, 5, { g: 0, t: 0 }])
})
sina('kısmi tahsilat düşülür', () => assert.equal(r([borc('KAPALI1'), borc('KAPALI1', { isTahsilat: true, gumrukBedeli: -200 })]).toplam.g, 300))
sina('tam karşılanan borç belirsize düşer', () => {
  const x = r([borc('KAPALI1'), borc('KAPALI1', { isTahsilat: true, gumrukBedeli: -500 })])
  assert.deepEqual([x.kesin.length, x.belirsiz.length], [0, 1])
})
sina('firma süzgeci', () => assert.equal(r([borc('KAPALI1')], 'F B').kesin.length, 0))
console.log(`Ödemesiz çıkış kuralları: ${n} durum geçti.`)
