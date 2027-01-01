import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const yukle = async (ad) => {
  const paket = await rolldown({ input: yol(`../src/lib/${ad}.ts`) })
  await paket.write({ file: yol(`../node_modules/.tmp/test-${ad}.mjs`), format: 'esm' })
  return import(new URL(`../node_modules/.tmp/test-${ad}.mjs`, import.meta.url).href)
}
const m = await yukle('gonderici-ekle')
const d = await yukle('duzenle')
const o = await yukle('oneriler')
const gomulu = JSON.parse(readFileSync(yol('../src/data/gondericiler.json'), 'utf8'))
const kopya = (x) => (x === undefined ? undefined : structuredClone(x))

// Gömülü 39 kodun hepsi yeni kuralı sağlar
assert.equal(gomulu.length, 39)
for (const g of gomulu) assert.equal(m.gondericiHatasi(g), null, g.id)

function sahte(veri = {}) {
  const oku = (y) => y.split('/').reduce((x, k) => x?.[k], veri) ?? null
  const depo = {
    veri,
    araya: null,
    oku: async (y) => kopya(oku(y)),
    async gondericiIslem(fn) {
      depo.araya?.()
      depo.araya = null
      // Gerçek işlem gibi: önce boş önbellek, sonra sunucudaki değer.
      const ilk = fn(null)
      const s = veri.ekGonderici === undefined ? ilk : fn(kopya(veri.ekGonderici))
      if (s === undefined || s === null) return false
      assert.ok(m.gondericiFarkiUygun(veri.ekGonderici, s), 'fark denetimi')
      if (s.length) veri.ekGonderici = kopya(s)
      else delete veri.ekGonderici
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
const kim = () => ({ kim: 'test', simdi: 1000 + no, kayitNo: `k${no++}` })
const giris = (ek) => ({ ad: '  Yeni   Auto GmbH ', id: ' 21de 000999999 ', ...ek })

assert.ok(m.kartTanir('21DE000666122') && !m.kartTanir('2117000672396') && m.idGecerli('2117000672396'))

let depo = sahte()
const k1 = kim()
assert.equal(await m.gondericiEkle(depo, giris(), gomulu, k1), '21DE000999999 - YENI AUTO GMBH')
assert.deepEqual(depo.veri.ekGonderici, [{ id: '21DE000999999', ad: 'YENI AUTO GMBH' }])
assert.equal(depo.veri.v2Kayit[k1.kayitNo].durum, 'tamam')
assert.equal(depo.veri._meta.device, 'v2-web')
const k2 = kim()
await m.gondericiEkle(depo, giris({ id: '21DE000999998' }), gomulu, k2)
assert.deepEqual(depo.veri.ekGonderici.map((x) => x.id), ['21DE000999998', '21DE000999999'], 'aynı ad farklı ID eklenir, başa')
// Öneri listesi kodu "ID - AD" metninden geri okur
assert.deepEqual(o.gondericiAdaylari(depo.veri.ekGonderici, ['21DE000999999 - YENI AUTO GMBH']).map((a) => a.sayi).sort(), [0, 1])

for (const [ek, desen] of [
  [{ ad: '21DE000999999 - Yeni Auto' }, /ID yazmayın/], [{ ad: ' ' }, /zorunlu/], [{ id: '' }, /zorunlu/], [{ ad: '---' }, /geçersiz/], [{ ad: 'A'.repeat(151) }, /uzun/],
  [{ id: '12345' }, /harf\/rakam/], [{ id: '21DE-000999997' }, /harf\/rakam/], [{ id: 'ABCDEFGHIJKL' }, /harf\/rakam/],
]) await assert.rejects(m.gondericiEkle(depo, giris(ek), gomulu, kim()), desen)
const gunlukSayisi = Object.keys(depo.veri.v2Kayit).length
await assert.rejects(m.gondericiEkle(depo, giris({ id: '21de000999999' }), gomulu, kim()), /zaten kayıtlı/)
await assert.rejects(m.gondericiEkle(depo, giris({ id: gomulu[0].id.toLowerCase() }), gomulu, kim()), m.MukerrerGonderici)
assert.equal(Object.keys(depo.veri.v2Kayit).length, gunlukSayisi, 'bilinen mükerrer günlüğe düşmez')

// Araya aynı ID girerse yazılmaz
depo.araya = () => depo.veri.ekGonderici.unshift({ id: '21DE000999990', ad: 'BASKA' })
const k3 = kim()
await assert.rejects(m.gondericiEkle(depo, giris({ id: '21DE000999990' }), gomulu, k3), /zaten kayıtlı/)
assert.equal(depo.veri.v2Kayit[k3.kayitNo].durum, 'iptal')

// İki ekleme de geri alınır; başkasının kaydı kalır
await m.gondericiGeriAl(depo, k1.kayitNo, kim())
await m.gondericiGeriAl(depo, k2.kayitNo, kim())
assert.deepEqual(depo.veri.ekGonderici, [{ id: '21DE000999990', ad: 'BASKA' }])
await assert.rejects(m.gondericiGeriAl(depo, k1.kayitNo, kim()), /geri alınmadı/)

// Son kaydın geri alınması ve sonradan değişen kayıt
depo = sahte()
const k4 = kim()
await m.gondericiEkle(depo, giris(), gomulu, k4)
depo.veri.ekGonderici[0].ad = 'PORTALDA DEGISTI'
await assert.rejects(m.gondericiGeriAl(depo, k4.kayitNo, kim()), /geri alınmadı/)
depo.veri.ekGonderici[0].ad = 'YENI AUTO GMBH'
await m.gondericiGeriAl(depo, k4.kayitNo, kim())
assert.equal(depo.veri.ekGonderici, undefined)

// Toplu değişiklik reddedilir
const a = { id: '21DE000000001', ad: 'A' }
const b = { id: '21DE000000002', ad: 'B' }
assert.ok(!m.gondericiFarkiUygun([a, b], []))
assert.ok(!m.gondericiFarkiUygun([a], [a, b]), 'sona ekleme yok')
assert.ok(!m.gondericiFarkiUygun([a], [{ ...b }, { ...a, ad: 'X' }]))
assert.ok(!m.gondericiFarkiUygun([a], { 0: b, 1: a }))
assert.deepEqual(d.sonradanDegisen({}, Object.values(depo.veri.v2Kayit)), [])
console.log('Gönderici ekleme kuralları: biçim, mükerrer ID, araya girme ve geri alma geçti.')
