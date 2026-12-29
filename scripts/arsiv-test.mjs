// Arşiv kaydı kapatma kuralları, uydurma kayıtlarla ve bellekteki depoyla sınanır.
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
const t = await yukle('arsiv-kapat')
const m = await yukle('duzenle')

const A = 'TEST0000000000001', B = 'TEST0000000000002'
const veriYap = (ek = {}) => ({
  decl: [{ sasi: B, evrak: 'Açık' }], gelecekData: [], v2Kayit: {},
  firm: { 'F A': [{ sasi: B, evrak: 'Açık' }, { sasi: A, evrak: 'Açık', durum: 'YOLDA', taslak: true, fatura: 1 }] }, ...ek,
})
function sahte(veri, arada) {
  const oku = (y) => structuredClone(y.split('/').reduce((x, k) => x?.[k], veri) ?? null)
  const koy = (y, v) => { const p = y.split('/'); const son = p.pop(); p.reduce((x, k) => (x[k] ??= {}), veri)[son] = structuredClone(v) }
  return {
    veri,
    oku: async (y) => oku(y),
    islem: async (y, fn) => {
      assert.ok(m.kayitYoluUygun(y), `yol: ${y}`)
      assert.equal(fn(null), null)
      arada?.(veri)
      const s = fn(oku(y))
      if (s === undefined) return false
      koy(y, s)
      return true
    },
    guncelle: async (yama) => { for (const [y, v] of Object.entries(yama)) { assert.ok(m.yamaYoluUygun(y), `yol: ${y}`); koy(y, v) } },
  }
}
let no = 0
const kim = () => ({ kim: 'sinama', simdi: 1000 + no, kayitNo: `k${++no}` })
let sayi = 0
const sina = async (ad, is) => { try { await is(); sayi++ } catch (e) { console.error(`KALDI: ${ad}`); throw e } }

await sina('yalnız ana listede olmayan açık kayıt listelenir', async () => {
  assert.deepEqual((await t.arsivKayitlari(sahte(veriYap()), 'F A')).map((k) => k.sasi), [A])
})
await sina('yalnız evrak değişir ve geri alınır', async () => {
  const d = sahte(veriYap())
  await t.arsivKapat(d, 'F A', A, kim())
  assert.deepEqual(d.veri.firm['F A'][1], { sasi: A, evrak: 'Kapalı', durum: 'YOLDA', taslak: true, fatura: 1 })
  assert.deepEqual(d.veri.firm['F A'][0], veriYap().firm['F A'][0])
  assert.deepEqual(d.veri.decl, veriYap().decl)
  const [id, k] = Object.entries(d.veri.v2Kayit)[0]
  assert.equal(k.durum, 'tamam')
  d.veri.firm['F A'].unshift({ sasi: 'TEST0000000000003', evrak: 'Açık' })
  await t.arsivGeriAl(d, id, kim())
  assert.equal(d.veri.firm['F A'][2].evrak, 'Açık')
})
await sina('ana listedeki, mükerrer, kapalı ve olmayan kayıt reddedilir', async () => {
  await assert.rejects(t.arsivKapat(sahte(veriYap()), 'F A', B, kim()), /ana listede/)
  await assert.rejects(t.arsivKapat(sahte(veriYap({ gelecekData: [{ sasi: A }] })), 'F A', A, kim()), /Gelecek/)
  await assert.rejects(t.arsivKapat(sahte(veriYap({ firm: { 'F A': [{ sasi: A, evrak: 'Açık' }, { sasi: A, evrak: 'Açık' }] } })), 'F A', A, kim()), /birden fazla/)
  await assert.rejects(t.arsivKapat(sahte(veriYap({ firm: { 'F A': [{ sasi: A, evrak: 'Kapalı' }] } })), 'F A', A, kim()), /değişmiş/)
  await assert.rejects(t.arsivKapat(sahte(veriYap()), 'F B', A, kim()), /bulunamadı/)
})
await sina('arada değişen kayda yazılmaz', async () => {
  const d = sahte(veriYap(), (v) => { v.firm['F A'][1].evrak = 'K.YOK' })
  await assert.rejects(t.arsivKapat(d, 'F A', A, kim()), /değişmiş/)
  assert.equal(d.veri.firm['F A'][1].evrak, 'K.YOK')
  assert.equal(Object.values(d.veri.v2Kayit)[0].durum, 'iptal')
})
console.log(`Arşiv kapatma kuralları: ${sayi} durum geçti.`)
