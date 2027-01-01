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
const G = m.SABLON_GTIP
const gtipli = () => {
  const v = veri()
  for (const a of [v.decl[1], v.firm['F A'][1]]) Object.assign(a, { gtip: '8703.50.00.00.00', tseSablon: { 'tse-gtipNo': '8703.33.19.00.00', 'tse-marka': 'X' } })
  return v
}
const esitle = { [G]: '8703.50.00.00.00' }
const gorulenGtip = { [G]: '8703.33.19.00.00' }
await sina('şablon GTİP: yalnız o alan (iki kopyada) değişir; günlük ve geri alma', async () => {
  const d = sahte(gtipli())
  await m.degistir(d, ist(esitle, gorulenGtip), kim())
  const beklenen = gtipli()
  beklenen.decl[1].tseSablon['tse-gtipNo'] = beklenen.firm['F A'][1].tseSablon['tse-gtipNo'] = '8703.50.00.00.00'
  assert.deepEqual(d.veri.decl, beklenen.decl)
  assert.deepEqual(d.veri.firm, beklenen.firm)
  assert.deepEqual(d.veri.kiymet, beklenen.kiymet)
  assert.deepEqual(gunluk(d)[0][1].degisen, [{ yol: G, eski: '8703.33.19.00.00', yeni: '8703.50.00.00.00' }])
  await m.geriAl(d, gunluk(d)[0][0], kim())
  assert.deepEqual(d.veri.decl, gtipli().decl)
  assert.deepEqual(d.veri.firm, gtipli().firm)
})
await sina('şablon GTİP: asıl GTİP dışında değer ve asıl GTİP alanı yazılamaz', async () => {
  const d = sahte(gtipli())
  await assert.rejects(m.degistir(d, ist({ [G]: '8703.80.10.00.00' }, gorulenGtip), kim()), /eşitlenebilir/)
  await assert.rejects(m.degistir(d, ist({ ...esitle, not: 'x' }, { ...gorulenGtip, not: 'kalır' }), kim()), /eşitlenebilir/)
  await assert.rejects(m.degistir(d, ist({ gtip: '8703.33.19.00.00' }, { gtip: '8703.50.00.00.00' }), kim()), /değiştirilemez/)
  assert.deepEqual(d.veri.decl, gtipli().decl)
  assert.equal(gunluk(d).length, 0)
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

// --- Faz 3B: not, cari hareket ve günlük durumu ---
const yukle = async (ad) => {
  const p = await rolldown({ input: fileURLToPath(new URL(`../src/lib/${ad}.ts`, import.meta.url)) })
  const h = new URL(`../node_modules/.tmp/${ad}.mjs`, import.meta.url)
  writeFileSync(h, (await p.generate({ format: 'esm' })).output[0].code)
  return import(h.href)
}
const c = await yukle('cari-yaz')
const g = await yukle('gunluk')
sayi = 0
function cariSahte(liste) {
  const d = sahte({ cariData: { 'F A': liste, DIGER: [{ aciklama: 'x' }] } })
  d.listeIslem = async (y, fn) => {
    assert.ok(c.cariYoluUygun(y), `yol: ${y}`)
    d.araya?.()
    d.araya = null
    fn(null)
    const eski = await d.oku(y)
    const s = fn(await d.oku(y))
    if (s === undefined || s === null) return false
    assert.ok(c.listeFarkiUygun(eski, s), 'liste farkı bir satırdan büyük')
    d.veri.cariData['F A'] = kopya(s)
    d.yazilan.push(y)
    return true
  }
  return d
}
const eskiSatirlar = () => [
  { tarih: '01.01.2026', aciklama: 'BMW X5', sasi: SASI, gumrukBedeli: 0, tseBedeli: 0, tur: 'alacak', isCikti: false, odendi: false },
  { tarih: '01.01.2026', aciklama: 'devir', gumrukBedeli: 100, tur: 'alacak' },
]
const borc = { tur: 'borc', g: 500, t: 1200.5, aciklama: 'BMW X5', sasi: SASI }
const tahsilat = { tur: 'tahsilat', g: 250, t: 0, aciklama: 'havale', sasi: '' }
const ekle = (d, giris, ek = {}) => c.hareketEkle(d, { firma: 'F A', giris, v2Id: ek.v2Id ?? `v${no + 1}`, yineDe: !!ek.yineDe }, kim())
const cariGunluk = (d) => Object.entries(d.veri.v2CariKayit ?? {})
const kart = (d) => d.veri.cariData['F A']

await sina('not yazılır, firma kopyası güncellenir, uzun not reddedilir', async () => {
  const d = sahte(veri())
  await m.degistir(d, ist({ not: 'iki satır\nnot' }, { not: 'kalır' }), kim())
  assert.equal(d.veri.firm['F A'][1].not, 'iki satır\nnot')
  await assert.rejects(m.degistir(d, ist({ not: 'x'.repeat(1001) }, { not: 'iki satır\nnot' }), kim()), /geçersiz/)
})
await sina('borç ve tahsilat başa eklenir, diğer satırlar ve kartlar aynı kalır', async () => {
  const d = cariSahte(eskiSatirlar())
  await ekle(d, borc)
  await ekle(d, tahsilat)
  assert.equal(kart(d).length, 4)
  assert.deepEqual(kart(d).slice(2), eskiSatirlar())
  assert.deepEqual([kart(d)[0].gumrukBedeli, kart(d)[0].isTahsilat, kart(d)[0].odendi, kart(d)[0].tur], [-250, true, false, 'borc'])
  assert.deepEqual(c.bakiye(kart(d)), { g: 350, t: 1200.5 })
  assert.equal(d.veri.cariData.DIGER.length, 1)
  assert.equal(d.veri._meta.device, 'v2-web')
  assert.ok(cariGunluk(d).every(([, k]) => k.durum === 'tamam'))
})
await sina('aynı onayın tekrarı ikinci satır yazmaz; benzer hareket onaysız yazılmaz', async () => {
  const d = cariSahte(eskiSatirlar())
  await ekle(d, borc, { v2Id: 'a' })
  await ekle(d, borc, { v2Id: 'a' })
  assert.equal(kart(d).length, 3)
  await assert.rejects(ekle(d, borc, { v2Id: 'b' }), /benzer/)
  await ekle(d, borc, { v2Id: 'b', yineDe: true })
  assert.equal(kart(d).length, 4)
  await ekle(d, tahsilat, { v2Id: 't' })
  await assert.rejects(ekle(d, tahsilat, { v2Id: 'u' }), /benzer/)
})
await sina('son adım hata verirse tekrar deneme tek satır bırakır, günlüğü ve _meta işaretini tamamlar', async () => {
  const d = cariSahte(eskiSatirlar())
  const asil = d.guncelle
  d.guncelle = async (yama) => {
    if (yama._meta) throw new Error('bağlantı koptu')
    return asil(yama)
  }
  await assert.rejects(ekle(d, borc, { v2Id: 'a' }), /koptu/)
  assert.equal(cariGunluk(d)[0][1].durum, 'basladi')
  d.guncelle = asil
  await ekle(d, borc, { v2Id: 'a' })
  assert.equal(kart(d).length, 3)
  assert.deepEqual(cariGunluk(d).map(([, k]) => k.durum), ['tamam'])
  assert.equal(d.veri._meta.device, 'v2-web')
})
await sina('araç listesi: aynı vergi numaralı firmalar, numara yoksa ad', async () => {
  const s = (firma, sasi) => ({ id: sasi, arac: { firma, sasi } })
  const l = [s('A', '1'), s('A Ltd', '2'), s('B', '3'), s('a', '1')]
  const liste = (f, meta) => c.firmaAraclari(f, l, meta).map((x) => x.arac.sasi)
  assert.deepEqual(liste('A', { A: { vergiNo: '9' }, 'A Ltd': { tcNo: '9' } }), ['1', '2'])
  assert.deepEqual(liste('A', null), ['1'])
  assert.deepEqual(liste('A_', { A_: { vergiNo: '7' } }), [])
})
await sina('araya portal satırı girerse korunur; araya benzeri girerse yazılmaz', async () => {
  const d = cariSahte(eskiSatirlar())
  d.araya = () => kart(d).unshift({ aciklama: 'portal', gumrukBedeli: 9 })
  await ekle(d, borc)
  assert.deepEqual(kart(d).map((h) => h.aciklama), ['BMW X5', 'portal', 'BMW X5', 'devir'])
  const e = cariSahte(eskiSatirlar())
  e.araya = () => kart(e).unshift({ sasi: SASI, gumrukBedeli: 500, aciklama: 'portal' })
  await assert.rejects(ekle(e, borc), /benzer/)
  assert.equal(kart(e).length, 3)
  assert.equal(cariGunluk(e)[0][1].durum, 'iptal')
})
await sina('olmayan kart, bozuk yapı ve geçersiz tutar reddedilir', async () => {
  const d = cariSahte(eskiSatirlar())
  await assert.rejects(c.hareketEkle(d, { firma: 'YOK', giris: borc, v2Id: 'a', yineDe: false }, kim()), /bulunamadı/)
  await assert.rejects(c.hareketEkle(d, { firma: 'A/B', giris: borc, v2Id: 'a', yineDe: false }, kim()), /yazılamıyor/)
  for (const giris of [{ ...borc, g: -1 }, { ...borc, g: 0, t: 0 }, { ...borc, g: 1.001 }, { ...tahsilat, t: 5 }, { ...borc, aciklama: ' ' }]) {
    await assert.rejects(ekle(d, giris))
  }
  d.veri.cariData['F A'] = { 0: eskiSatirlar()[0] }
  await assert.rejects(ekle(d, borc), /bulunamadı/)
  assert.deepEqual(d.yazilan, [])
  assert.ok(!c.cariYoluUygun('cariData') && !c.cariYoluUygun('cariData/a/0') && !c.cariYoluUygun('decl/1'))
  assert.ok(!c.listeFarkiUygun([{ a: 1 }], [{ a: 2 }, { v2Id: 'z' }]) && !c.listeFarkiUygun([{ a: 1 }, { a: 2 }], [{ a: 2 }]))
})
await sina('geri alma birebir; kapatılmış ya da değişmiş satır geri alınmaz; iki kez olmaz', async () => {
  const d = cariSahte(eskiSatirlar())
  await ekle(d, borc, { v2Id: 'a' })
  const id = cariGunluk(d)[0][0]
  kart(d)[0].odendi = true
  await assert.rejects(c.hareketGeriAl(d, id, kim()), /kapatılmış/)
  delete kart(d)[0].odendi
  kart(d).unshift({ aciklama: 'portal' })
  await c.hareketGeriAl(d, id, kim())
  assert.deepEqual(kart(d), [{ aciklama: 'portal' }, ...eskiSatirlar()])
  await assert.rejects(c.hareketGeriAl(d, id, kim()), /kartta yok/)
  const durumlar = g.gunlukDurumlari(d.veri.v2CariKayit)
  assert.deepEqual(Object.values(durumlar).sort(), ['geriAlindi', 'geriAlma'])
  for (const [k, kayit] of cariGunluk(d)) assert.ok(!g.geriAlinabilir(kayit, durumlar[k]))
})
await sina('günlükte yazılmayan geri alma sayılmaz', async () => {
  const durumlar = g.gunlukDurumlari({ a: { durum: 'tamam' }, b: { durum: 'iptal', geriAlinan: 'a' } })
  assert.deepEqual(durumlar, { a: 'gecerli', b: 'yazilmadi' })
})
console.log(`Cari ve günlük kuralları: ${sayi} durum geçti.`)

// Evrak listesi: kaldırma ve sıralama.
{
  const A = 'A'.repeat(33), B = 'B'.repeat(33)
  const kayit = { sasi: 'TEST0000000000009', taranmisEvraklar: { [A]: '1', [B]: '2' } }
  const depo = sahte({ decl: [kopya(kayit)], firm: { 'F A': [kopya(kayit)] } })
  const kim = (n) => ({ kim: 't', simdi: n, kayitNo: `e${n}` })
  const yol = `evrakGizli/${A}`
  await m.degistir(depo, { sasi: kayit.sasi, yeni: { [yol]: true }, gorulen: { [yol]: null }, aciklama: 'Evrak 1' }, kim(1))
  await m.degistir(depo, { sasi: kayit.sasi, yeni: { evrakSira: `${B},${A}` }, gorulen: { evrakSira: null } }, kim(2))
  for (const k of [depo.veri.decl[0], depo.veri.firm['F A'][0]]) {
    assert.equal(k.evrakGizli[A], true)
    assert.equal(k.evrakSira, `${B},${A}`)
    assert.deepEqual(k.taranmisEvraklar, kayit.taranmisEvraklar)
  }
  assert.equal(depo.veri.v2Kayit.e1.aciklama, 'Evrak 1')
  await assert.rejects(m.degistir(depo, { sasi: kayit.sasi, yeni: { evrakSira: `${A},${B}` }, gorulen: { evrakSira: null } }, kim(3)), /değişmiş/)
  await assert.rejects(m.degistir(depo, { sasi: kayit.sasi, yeni: { evrakSira: `${A},${A}` }, gorulen: { evrakSira: `${B},${A}` } }, kim(4)), /geçersiz/)
  await assert.rejects(m.degistir(depo, { sasi: kayit.sasi, yeni: { [`taranmisEvraklar/${A}`]: null }, gorulen: {} }, kim(5)), /değiştirilemez/)
  await m.geriAl(depo, 'e1', kim(6))
  assert.equal(depo.veri.decl[0].evrakGizli?.[A], undefined)
  console.log('Evrak listesi kuralları: kaldırma, sıralama, çakışma ve geri alma geçti.')
}

// Evrak adları: kayıtlı ad, okunan alanın kaynağı, kimlik kodu; kaldırma ve sıralama adı değiştirmez.
{
  const p = await rolldown({ input: fileURLToPath(new URL('../src/lib/evrak-dosyalari.ts', import.meta.url)) })
  const h = new URL('../node_modules/.tmp/evrak-dosyalari.mjs', import.meta.url)
  writeFileSync(h, (await p.generate({ format: 'esm' })).output[0].code)
  const e = await import(h.href)
  const [A, B, C, D] = ['A', 'B', 'C', 'D'].map((x) => x.repeat(27) + 'x' + x.repeat(5))
  const sasi = 'TEST0000000000009'
  const kaynak = (dosyaId, ad) => ({ deger: '1', kaynak: { dosyaId, ad } })
  const kayit = {
    sasi,
    taranmisEvraklar: { [A]: '4', [B]: '3', [C]: '2', [D]: '1' },
    evrakAjani: { [A]: { ad: `${sasi}_CoC.pdf`, tur: 'COC' } },
    evrakAlanlari: { T2: { mrn: kaynak(B, 'T2 belgesi.pdf'), no: kaynak(A, 'başka.pdf') }, fatura: { no: kaynak(C, 'OCR önerisi kabul'), tutar: kaynak(D, 'Elle giriş') } },
  }
  const adlar = (k) => Object.fromEntries(Object.values(e.evrakListesi(k)).flat().map((x) => [x.id, x.ad]))
  const beklenen = { [A]: `${sasi}_CoC.pdf`, [B]: 'T2 belgesi.pdf', [C]: e.kodu(C), [D]: e.kodu(D) }
  assert.deepEqual(adlar(kayit), beklenen)
  const degismis = { ...kayit, evrakSira: [D, C, B, A].join(','), evrakGizli: { [C]: true } }
  assert.deepEqual(adlar(degismis), beklenen)
  assert.deepEqual(e.evrakListesi(degismis).gorunen.map((x) => x.id), [D, B, A])
  assert.deepEqual(e.evrakListesi(degismis).kaldirilan.map((x) => [x.ad, x.adsiz]), [[e.kodu(C), true]])
  assert.equal(e.kisaAd(beklenen[A], sasi), 'CoC.pdf')
  assert.equal(e.kisaAd(`${sasi}.pdf`, sasi), `${sasi}.pdf`)
  assert.equal(e.kisaAd('T2 belgesi.pdf', sasi), 'T2 belgesi.pdf')
  const roz = Object.fromEntries(e.evrakListesi(kayit).gorunen.map((x) => [x.id, e.turRozeti(x)]))
  assert.deepEqual(roz, { [A]: 'PDF', [B]: 'PDF', [C]: 'Dosya', [D]: 'Dosya' })
  console.log('Evrak adı kuralları: ad kaynakları, kod, rozet, kaldırma ve sıralama geçti.')

  // Büyütülmüş görünümde çoklu resim geçişi: galeri görünen (gizlenmemiş, sıralı) listeyi gezer.
  const q = await rolldown({ input: fileURLToPath(new URL('../src/lib/galeri.ts', import.meta.url)) })
  const gh = new URL('../node_modules/.tmp/galeri.mjs', import.meta.url)
  writeFileSync(gh, (await q.generate({ format: 'esm' })).output[0].code)
  const { komsu, kaydirmaYonu } = await import(gh.href)
  const kimlikler = e.evrakListesi(degismis).gorunen.map((x) => x.id) // D, B, A; C gizli
  assert.deepEqual([komsu(kimlikler, D, 1), komsu(kimlikler, B, 1), komsu(kimlikler, A, 1)], [B, A, D])
  assert.equal(komsu(kimlikler, D, -1), A)
  assert.equal(komsu(kimlikler, C, 1), null)
  assert.equal(komsu([A], A, 1), A)
  assert.deepEqual([kaydirmaYonu(-80, 10), kaydirmaYonu(80, -10), kaydirmaYonu(-30, 0), kaydirmaYonu(-60, 90), kaydirmaYonu(0, 0)], [1, -1, 0, 0, 0])
  console.log('Evrak galerisi: gizli dosya atlama, sıra, baş/son dönüşü ve kaydırma yönü geçti.')
}
