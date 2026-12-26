// Yazma kurallarını sahte bir depoda sınar; Firebase'e bağlanmaz.
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rolldown } from 'rolldown'

const paket = await rolldown({ input: fileURLToPath(new URL('../src/lib/duzenle.ts', import.meta.url)) })
const { output } = await paket.generate({ format: 'esm' })
const hedef = new URL('../node_modules/.tmp/duzenle.mjs', import.meta.url)
mkdirSync(new URL('.', hedef), { recursive: true })
writeFileSync(hedef, output[0].code)
const m = await import(hedef.href)

const kopya = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)))
const bol = (y) => y.split('/')
function sahte(veri) {
  const oku = (y) => bol(y).reduce((x, k) => x?.[k], veri) ?? null
  const koy = (y, v) => {
    const p = bol(y)
    const son = p.pop()
    const ust = p.reduce((x, k) => (x[k] ??= {}), veri)
    if (v === null) delete ust[son]
    else ust[son] = kopya(v)
  }
  const yazilan = []
  const depo = {
    veri, yazilan, araya: null,
    oku: async (y) => kopya(oku(y)),
    async islem(y, fn) {
      assert.ok(m.kayitYoluUygun(y), `yol: ${y}`)
      depo.araya?.(y)
      depo.araya = null
      fn(null) // gerçek SDK'da ilk deneme boş önbellekle olabilir
      const s = fn(kopya(oku(y)))
      if (s === undefined) return false
      koy(y, s)
      yazilan.push(y)
      return s !== null
    },
    async guncelle(yama) {
      for (const [y, v] of Object.entries(yama)) {
        assert.ok(m.yamaYoluUygun(y), `yol: ${y}`)
        koy(y, v)
      }
    },
  }
  return depo
}
const SASI = 'TEST0000000000001'
const arac = () => ({ sasi: SASI, firma: 'F A', tarih: '01.02.2026', ekSure: '', evrakler: { TSE: 1 }, not: 'kalır' })
const diger = () => ({ sasi: 'TEST0000000000002', tarih: '03.03.2026' })
const veri = () => ({
  decl: [diger(), arac()],
  firm: { 'F A': [diger(), arac()] },
  kiymet: [{ sasi: SASI, tarih: '01.02.2026', durum: 'Açık' }],
})
let no = 0
const kim = () => ({ kim: 'sinama@example.com', simdi: 1000 + no, kayitNo: `k${++no}` })
const gunluk = (d) => Object.entries(d.veri.v2Kayit ?? {})
const ist = (yeni, gorulen) => ({ sasi: SASI, yeni, gorulen })
let sayi = 0
const sina = async (ad, f) => {
  try { await f(); sayi++ } catch (e) { console.error(`KALDI: ${ad}\n`, e); process.exit(1) }
}

await sina('tek alan; decl ve firma kopyası; başka hiçbir şey değişmez', async () => {
  const d = sahte(veri())
  await m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim())
  const beklenen = veri()
  beklenen.decl[1].ekSure = beklenen.firm['F A'][1].ekSure = '10.02.2026'
  assert.deepEqual(d.veri.decl, beklenen.decl)
  assert.deepEqual(d.veri.firm, beklenen.firm)
  assert.deepEqual(d.veri.kiymet, beklenen.kiymet)
  assert.deepEqual(d.yazilan, ['decl/1', 'firm/F A/1'])
  assert.equal(d.veri._meta.device, 'v2-web')
  assert.equal(gunluk(d)[0][1].durum, 'tamam')
})
await sina('araya yeni araç girerse yanlış araca yazılmaz', async () => {
  const d = sahte(veri())
  d.araya = () => d.veri.decl.unshift({ sasi: 'TEST0000000000009' })
  await assert.rejects(m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim()), /değişmiş/)
  assert.ok(d.veri.decl.every((a) => a.ekSure !== '10.02.2026'))
  assert.equal(gunluk(d)[0][1].durum, 'iptal')
})
await sina('değer bu arada değiştiyse yazılmaz', async () => {
  const d = sahte(veri())
  d.araya = () => (d.veri.decl[1].ekSure = '05.02.2026')
  await assert.rejects(m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim()), /değişmiş/)
  assert.equal(d.veri.decl[1].ekSure, '05.02.2026')
  assert.equal(d.veri._meta, undefined)
})
await sina('ekrandaki değer eskiyse günlük bile yazılmaz', async () => {
  const d = sahte(veri())
  await assert.rejects(m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '09.09.2026' }), kim()), /değişmiş/)
  assert.equal(d.veri.v2Kayit, undefined)
})
await sina('çift şasi ve olmayan araç reddedilir', async () => {
  const d = sahte({ decl: [arac(), arac()] })
  await assert.rejects(m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim()), /birden fazla/)
  await assert.rejects(m.degistir(sahte({ decl: [diger()] }), ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim()), /bulunamadı/)
})
await sina('firma kopyası yoksa yalnız araç yazılır', async () => {
  const d = sahte({ decl: [arac()] })
  await m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim())
  assert.deepEqual(d.yazilan, ['decl/0'])
})
await sina('izinsiz alan ve geçersiz değer', async () => {
  for (const [yeni, gorulen] of [[{ firma: 'X' }, { firma: 'F A' }], [{ evrak: 'Kapalı' }, {}], [{ 'evrakler/X': true }, {}]]) {
    await assert.rejects(m.degistir(sahte(veri()), ist(yeni, gorulen), kim()), /değiştirilemez/)
  }
  assert.ok(!m.kayitYoluUygun('decl') && !m.kayitYoluUygun('firm/F A') && !m.yamaYoluUygun('decl') && !m.yamaYoluUygun('decl/1') && !m.yamaYoluUygun('users/x'))
})
await sina('geçersiz değerler yazılmaz', async () => {
  for (const yeni of [{ ekSure: '31.02.2026' }, { ekSure: '2026-02-10' }, { ekSure: null }, { 'evrakler/TSE': 3 }, { 'evrakler/COC': 'x' }]) {
    const d = sahte(veri())
    const gorulen = Object.fromEntries(Object.keys(yeni).map((y) => [y, m.degerOku(d.veri.decl[1], y)]))
    await assert.rejects(m.degistir(d, ist(yeni, gorulen), kim()), /geçersiz/)
    assert.equal(d.veri.v2Kayit, undefined)
  }
})
await sina('geri alma birebir: olmayan alan yine olmaz, kopyalar kendi eski değerine döner', async () => {
  const bas = veri()
  bas.firm['F A'][1].tarih = '31.01.2026' // kopya zaten farklı
  const d = sahte(kopya(bas))
  await m.degistir(d, ist({ tarih: '05.02.2026' }, { tarih: '01.02.2026' }), kim())
  assert.equal(d.veri.kiymet[0].tarih, '05.02.2026')
  await m.degistir(d, ist({ antTarih: '06.02.2026' }, { antTarih: null }), kim())
  await m.degistir(d, ist({ 'evrakler/COC': true, 'evraklerManuel/COC': true }, {}), kim())
  for (const [id] of gunluk(d).reverse()) await m.geriAl(d, id, kim())
  // Firebase boş nesneyi saklamaz.
  for (const a of [d.veri.decl[1], d.veri.firm['F A'][1]]) if (!Object.keys(a.evraklerManuel).length) delete a.evraklerManuel
  assert.deepEqual(d.veri.decl, bas.decl)
  assert.deepEqual(d.veri.firm, bas.firm)
  assert.deepEqual(d.veri.kiymet, bas.kiymet)
})
await sina('sonradan değişen kayıt geri alınmaz', async () => {
  const d = sahte(veri())
  await m.degistir(d, ist({ 'evrakler/TSE': 2 }, { 'evrakler/TSE': 1 }), kim())
  const id = gunluk(d)[0][0]
  d.veri.decl[1].evrakler.TSE = 0
  await assert.rejects(m.geriAl(d, id, kim()), /değişmiş/)
  assert.equal(d.veri.decl[1].evrakler.TSE, 0)
})
await sina('sonradan değiştirilen alan fark edilir', async () => {
  const d = sahte(veri())
  await m.degistir(d, ist({ ekSure: '10.02.2026' }, { ekSure: '' }), kim())
  await m.degistir(d, ist({ ekSure: '12.02.2026' }, { ekSure: '10.02.2026' }), kim())
  const kayitlar = () => gunluk(d).map(([, k]) => k)
  assert.deepEqual(m.sonradanDegisen(d.veri.decl[1], kayitlar()), [])
  d.veri.decl[1].ekSure = '20.02.2026' // portalda yeni bir değer: uyarı yok
  assert.deepEqual(m.sonradanDegisen(d.veri.decl[1], kayitlar()), [])
  d.veri.decl[1].ekSure = '10.02.2026' // v2 öncesine dönüş
  assert.deepEqual(m.sonradanDegisen(d.veri.decl[1], kayitlar()), ['ekSure'])
})
await sina("eskiden olmayan alan '' olarak dönerse uyarır; v2 geri alması uyarmaz", async () => {
  const d = sahte(veri())
  const kayitlar = () => gunluk(d).map(([, k]) => k)
  await m.degistir(d, ist({ antTarih: '06.02.2026' }, { antTarih: null }), kim())
  d.veri.decl[1].antTarih = ''
  assert.deepEqual(m.sonradanDegisen(d.veri.decl[1], kayitlar()), ['antTarih'])
  d.veri.decl[1].antTarih = '06.02.2026'
  await m.geriAl(d, gunluk(d)[0][0], kim())
  assert.deepEqual(m.sonradanDegisen(d.veri.decl[1], kayitlar()), [])
})
await sina('ihtilaf işareti araç kaydına dokunmaz', async () => {
  const d = sahte(veri())
  await m.etiketle(d, SASI, true, kim())
  assert.equal(d.veri.v2Etiket[SASI].ihtilafli, true)
  await m.etiketle(d, SASI, false, kim())
  assert.equal(d.veri.v2Etiket[SASI], undefined)
  assert.deepEqual(d.veri.decl, veri().decl)
  assert.deepEqual(d.yazilan, [])
})
console.log(`Yazma kuralları: ${sayi} durum geçti.`)
