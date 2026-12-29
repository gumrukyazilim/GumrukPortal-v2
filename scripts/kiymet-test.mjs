// Kıymet temizliği kuralları, uydurma satırlarla ve bellekteki depoyla sınanır.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

async function yukle(ad) {
  const paket = await rolldown({ input: fileURLToPath(new URL(`../src/lib/${ad}.ts`, import.meta.url)) })
  const { output } = await paket.generate({ format: 'esm' })
  const hedef = new URL(`../node_modules/.tmp/${ad}.mjs`, import.meta.url)
  mkdirSync(new URL('.', hedef), { recursive: true })
  writeFileSync(hedef, output[0].code)
  return import(hedef.href)
}
const t = await yukle('kiymet-temizlik')

const A = 'TEST0000000000001', B = 'TEST0000000000002'
const s = (sasi, ek = {}) => ({ sasi, marka: 'X', model: 'M', tarih: '01.02.2026', durum: 'Açık', kiymet: '', fatura: '10', ...ek })
const liste = () => [
  s('KISA123'), s(`${A} `), s(B, { tarih: '01.09..2026' }),
  s('TEST0000000000003', { model: 'DENALI', kiymet: 'K.YOK', durum: 'ESKI' }),
  s('TEST0000000000003', { model: 'DENALI 1500' }),
  s(''), s('', { marka: 'Y' }),
  s('TEST0000000000004', { kiymet: '5' }), s('TEST0000000000004', { kiymet: '6' }),
]
function sahte(kiymet) {
  const veri = { kiymet, v2Kayit: {} }
  return {
    veri,
    oku: async (y) => structuredClone(y.split('/').reduce((x, k) => x?.[k], veri) ?? null),
    kiymetIslem: async (fn) => {
      const once = structuredClone(veri.kiymet)
      assert.equal(fn(null), null, 'boş önbellekte sunucuya sorulmalı')
      const yeni = fn(structuredClone(once))
      if (yeni === undefined) return false
      assert.ok(t.kiymetFarkiUygun(once, yeni), 'yazma katmanı bu farkı reddederdi')
      veri.kiymet = yeni
      return true
    },
    guncelle: async (yama) => {
      for (const [y, v] of Object.entries(yama)) {
        const p = y.split('/')
        const son = p.pop()
        p.reduce((x, k) => (x[k] ??= {}), veri)[son] = structuredClone(v)
      }
    },
  }
}
let no = 0
const kim = () => ({ kim: 'sinama', simdi: 1000 + no, kayitNo: `k${++no}` })
let sayi = 0
const sina = async (ad, is) => { try { await is(); sayi++ } catch (e) { console.error(`KALDI: ${ad}`); throw e } }

await sina('öneriler: hane, boşluk, tarih, mükerrer; boş şasi ve çelişen tutar yok', () => {
  assert.deepEqual(t.temizlikOnerileri(liste()).map((o) => o.baslik.split(' · ')[1]), ['7 hane', 'şaside boşluk', 'bozuk tarih', 'mükerrer'])
})
await sina('hepsi uygulanır, sonra ters sırayla geri alınır', async () => {
  const d = sahte(liste())
  for (const o of t.temizlikOnerileri(liste())) await t.kiymetIslemi(d, o.islem, kim())
  assert.equal(d.veri.kiymet.length, 7)
  assert.equal(d.veri.kiymet[0].sasi, A)
  assert.equal(d.veri.kiymet[1].tarih, '01.09.2026')
  assert.deepEqual([d.veri.kiymet[2].model, d.veri.kiymet[2].kiymet, d.veri.kiymet[2].durum], ['DENALI 1500', 'K.YOK', 'ESKI'])
  const idler = Object.keys(d.veri.v2Kayit)
  assert.ok(idler.every((id) => d.veri.v2Kayit[id].durum === 'tamam'))
  for (const id of idler.reverse()) await t.kiymetGeriAl(d, id, kim())
  assert.deepEqual(d.veri.kiymet, liste())
})
await sina('arada değişen satıra yazılmaz', async () => {
  const d = sahte(liste())
  const [o] = t.temizlikOnerileri(liste())
  d.veri.kiymet[0].kiymet = '1'
  await assert.rejects(t.kiymetIslemi(d, o.islem, kim()), /değişmiş/)
  assert.equal(d.veri.kiymet.length, 9)
})
await sina('aynı satır ikinci kez geri eklenmez', async () => {
  const d = sahte(liste())
  await t.kiymetIslemi(d, t.temizlikOnerileri(liste())[0].islem, kim())
  const id = Object.keys(d.veri.v2Kayit)[0]
  await t.kiymetGeriAl(d, id, kim())
  await assert.rejects(t.kiymetGeriAl(d, id, kim()), /zaten var/)
})
await sina('şasisi boş satır silinemez', async () => {
  await assert.rejects(t.kiymetIslemi(sahte(liste()), { sil: s('') }, kim()), /Şasi/)
})
await sina('yazma koruması izinsiz farkı reddeder', () => {
  const l = liste()
  const degis = (i, ek) => l.map((r, j) => (j === i ? { ...r, ...ek } : r))
  assert.ok(!t.kiymetFarkiUygun(l, degis(0, { kiymet: '9' })))
  assert.ok(!t.kiymetFarkiUygun(l, degis(1, { sasi: B })))
  assert.ok(!t.kiymetFarkiUygun(l, degis(5, { tarih: '' })))
  assert.ok(!t.kiymetFarkiUygun(l, l.slice(2)))
  assert.ok(!t.kiymetFarkiUygun(l, l.filter((_, i) => i !== 5)))
  assert.ok(!t.kiymetFarkiUygun(l, []))
})
console.log(`Kıymet temizliği kuralları: ${sayi} durum geçti.`)
