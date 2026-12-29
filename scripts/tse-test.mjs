// TSE hazırlık, dosya denetimi ve CSV kurallarını sahte depoda sınar; Firebase'e bağlanmaz.
import { fileURLToPath } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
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
const t = await yukle('tse-hazirlik')
const m = await yukle('duzenle')
const df = await yukle('dosya-denetimi')
const c = await yukle('csv')

const SASI = 'TEST0000000000001'
const arac = (ek = {}) => ({
  sasi: SASI, firma: 'F A', tarih: '01.02.2026', ozetBeyan: '26TEST0000001', gtip: '870323', net: '2000',
  evrakLink: 'https://drive.google.com/drive/folders/sahte', ...ek,
})
function sahte(araclar) {
  const veri = { decl: araclar }
  const oku = (y) => y.split('/').reduce((x, k) => x?.[k], veri) ?? null
  return {
    veri,
    oku: async (y) => structuredClone(oku(y)),
    islem: async () => assert.fail('araç kaydına yazılmamalı'),
    listeIslem: async () => assert.fail('cariye yazılmamalı'),
    guncelle: async (yama) => {
      for (const [y, v] of Object.entries(yama)) {
        assert.ok(m.yamaYoluUygun(y) && y !== '_meta', `yol: ${y}`)
        const p = y.split('/')
        const son = p.pop()
        const ust = p.reduce((x, k) => (x[k] ??= {}), veri)
        if (v === null) delete ust[son]
        else ust[son] = structuredClone(v)
      }
    },
  }
}
let no = 0
const kim = () => ({ kim: 'sinama@example.com', simdi: 1000 + no, kayitNo: `k${++no}` })
let sayi = 0
const sina = async (ad, is) => { try { await is(); sayi++ } catch (e) { console.error(`KALDI: ${ad}`); throw e } }
const engeller = (d, n = 1) => t.kontroller(d, n).filter((k) => k.durum === 'engel').map((k) => k.ad)

await sina('uygun araçta engel yok; eksik GTİP ve ağırlık yalnız uyarı', () => {
  assert.deepEqual(engeller(arac()), [])
  assert.deepEqual(engeller(arac({ gtip: '', net: '' })), [])
})
await sina('zorunlu alanlar ve çift kayıt engeller', () => {
  assert.deepEqual(engeller(arac({ sasi: 'KISA', firma: '', tarih: 'x', ozetBeyan: 'a-1', evrakLink: 'https://example.com/x' }), 2),
    ['Şasi', 'Tek kayıt', 'Firma', 'Geliş tarihi', 'Özet beyan', 'Drive klasörü'])
  assert.deepEqual(engeller(arac({ gtip: '870380', tseSablon: { 'tse-yakitTuru': 'Benzin' } })), ['GTİP'])
})
await sina('onay yalnız v2 düğümüne ve günlüğe yazılır', async () => {
  const d = sahte([arac()])
  await t.hazirlikOnayla(d, SASI, true, kim(), t.hazirlikOzeti(d.veri.decl[0]))
  assert.deepEqual(d.veri.decl, [arac()])
  assert.equal(t.hazirlikDurumu(arac(), d.veri.v2TseHazirlik[SASI]), 'gecerli')
  await assert.rejects(t.hazirlikOnayla(d, SASI, true, kim(), t.hazirlikOzeti(d.veri.decl[0])), /zaten/)
  assert.equal(Object.keys(d.veri.v2Kayit).length, 1)
  assert.equal(t.hazirlikDurumu(arac({ net: '1' }), d.veri.v2TseHazirlik[SASI]), 'eskimis')
  assert.equal(t.hazirlikDurumu(arac({ tseBelgeNo: 'B1' }), d.veri.v2TseHazirlik[SASI]), 'eskimis')
})
await sina('başvuru izi, eksik alan veya onay kutusu yoksa hiçbir şey yazılmaz', async () => {
  for (const [kayit, kutu, hata] of [
    [arac({ evrakler: { TSE: 1 } }), true, /Kilitli/], [arac({ tseBasvuruGonderildi: true }), true, /Kilitli/],
    [arac({ tseBelgeNo: 'B1' }), true, /Kilitli/], [arac({ ozetBeyan: '' }), true, /Eksik/], [arac(), false, /doğrulamadan/],
  ]) {
    const d = sahte([kayit])
    await assert.rejects(t.hazirlikOnayla(d, SASI, kutu, kim(), t.hazirlikOzeti(kayit)), hata)
    assert.deepEqual(Object.keys(d.veri), ['decl'])
  }
})
await sina('kaldırma günlükte geri alma olur; eski onay yenisini kaldıramaz; yanlış uyarı çıkmaz', async () => {
  const d = sahte([arac()])
  await t.hazirlikOnayla(d, SASI, true, kim(), t.hazirlikOzeti(d.veri.decl[0]))
  const ilk = d.veri.v2TseHazirlik[SASI].kayitNo
  assert.deepEqual(m.sonradanDegisen(arac(), Object.values(d.veri.v2Kayit)), [])
  await assert.rejects(t.hazirlikKaldir(d, SASI, kim(), 'baska'), /daha yeni/)
  await t.hazirlikKaldir(d, SASI, kim(), ilk)
  assert.equal(d.veri.v2TseHazirlik[SASI], undefined)
  assert.equal(Object.values(d.veri.v2Kayit)[1].geriAlinan, ilk)
})
await sina('paket listesi: yalnız Drive bağlantısı "var"; okunmayan kaynak "bilinmiyor"', () => {
  const l = Object.fromEntries(t.paketListesi(arac({ tsePaket: { apmUrl: 'https://drive.google.com/file/d/x', egzozUrl: 'https://kotu.example' } })).map((p) => [p.ad, p.durum]))
  assert.equal(l['APM şablonu'], 'var')
  assert.equal(l['Egzoz belgesi'], 'yok')
  assert.equal(l.CoC, 'bilinmiyor')
})
await sina('dosya denetimi', () => {
  const r = df.dosyaDenetle([
    { name: 'coc.pdf', size: 10 }, { name: 'coc.pdf', size: 10 }, { name: 'WDBTEST0000000009.jpg', size: 10 },
    { name: 'a.exe', size: 0 }, { name: 'ordino.pdf', size: 30 * 1024 * 1024 },
  ], SASI)
  assert.equal(r[0].onerilenAd, `COC_${SASI}.pdf`)
  assert.equal(r[1].onerilenAd, `COC_${SASI}_2.pdf`)
  assert.deepEqual(r.map((x) => x.sorunlar.length), [0, 1, 1, 2, 1])
})
await sina('CSV: formül etkisiz, tırnak kaçışlı, uzun rakam bozulmaz', () => {
  const s = c.csvUret(['a'], [['=1+1'], ['x";y'], ['870323000000'], ['-5']])
  assert.ok(s.startsWith('﻿"a"\r\n'))
  assert.ok(s.includes(`"'=1+1"`) && s.includes('"x"";y"') && s.includes('="870323000000"') && s.includes(`"'-5"`))
})
await sina('kapalı araç ve ek başvuru izleri kilitler', async () => {
  assert.deepEqual(engeller(arac({ evrak: 'Kapalı' })), ['Araç durumu'])
  assert.equal(t.mukerrerIzleri(arac({ tseRaporPdfUrl: 'https://drive.google.com/file/d/x' })).length, 1)
  assert.equal(t.mukerrerIzleri(arac({ evrakAjani: { a: { tur: 'TSE_GIAI' } } })).length, 1)
  const d = sahte([arac({ evrak: 'Kapalı' })])
  await assert.rejects(t.hazirlikOnayla(d, SASI, true, kim(), t.hazirlikOzeti(d.veri.decl[0])), /Araç durumu/)
})
await sina('GTİP yalnız şablonda da denetlenir; yakıt yoksa ve kilo geçersizse uyarı', () => {
  assert.deepEqual(engeller(arac({ gtip: '', tseSablon: { 'tse-gtipNo': '870380', 'tse-yakitTuru': 'Benzin' } })), ['GTİP'])
  const uyari = (d) => t.kontroller(d, 1).filter((k) => k.durum === 'uyari').map((k) => k.ad)
  assert.ok(uyari(arac()).includes('GTİP'))
  for (const net of ['0', 'yok', '359297350037874', '60000']) assert.ok(uyari(arac({ net })).includes('Net ağırlık'), net)
  assert.ok(!uyari(arac({ net: '3.130 kg' })).includes('Net ağırlık'))
})
await sina('onay istenirken görülen değer değiştiyse yazılmaz', async () => {
  const d = sahte([arac({ net: '1999' })])
  await assert.rejects(t.hazirlikOnayla(d, SASI, true, kim(), t.hazirlikOzeti(arac())), /değişmiş/)
  assert.deepEqual(Object.keys(d.veri), ['decl'])
})
await sina('Türkçe yazılmış dosya adları tanınır', () => {
  const ad = (name) => df.dosyaDenetle([{ name, size: 1 }], SASI)[0].onerilenAd.split('_')[0]
  assert.deepEqual(['ORDİNO.pdf', 'İHRACAAT beyanı.pdf', 'SÜRE uzatımı.pdf', 'BEYANNAME.pdf'].map(ad), ['ORDİNO', 'İHRACAAT', 'SÜRE', 'BEYANNAME'])
})
console.log(`TSE hazırlık kuralları: ${sayi} durum geçti.`)
