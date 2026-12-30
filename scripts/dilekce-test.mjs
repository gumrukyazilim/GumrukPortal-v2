// Toplu süre dilekçesini sahte depoyla sınar; Firebase'e bağlanmaz.
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rolldown } from 'rolldown'

async function yukle(ad) {
  const paket = await rolldown({ input: fileURLToPath(new URL(`../src/lib/${ad}.ts`, import.meta.url)) })
  const { output } = await paket.generate({ format: 'esm' })
  const hedef = new URL(`../node_modules/.tmp/dilekce-${ad}.mjs`, import.meta.url)
  mkdirSync(new URL('.', hedef), { recursive: true })
  writeFileSync(hedef, output[0].code)
  return import(hedef.href)
}
const m = await yukle('toplu-dilekce')
const g = await yukle('gunluk')
const d = await yukle('duzenle')

const satir = (arac, id) => ({ id, arac, acik: true })
const a = satir({ sasi: 'WBA TEST-000001', firma: 'ÖRNEK', marka: 'BMW', model: 'X5', ozetBeyan: '26342400IM000111', tarih: '01.12.2026' }, 'a')
const b = satir({ sasi: 'W1NTEST000002', firma: 'ÖRNEK', ozetBeyan: '26341300 IM 000849', antTarih: '05.12.2026' }, 'b')
const c = satir({ sasi: 'WAUTEST000003', firma: 'DEMO', ozetBeyan: 'serbest' }, 'c')

assert.equal(m.gumrukAdi(a), 'Yeşilköy')
assert.equal(m.gumrukAdi(b), 'Muratbey')
assert.equal(m.gumrukAdi(c), m.BELIRSIZ)
assert.equal(m.gumrukAdi(satir({ ozetBeyan: '', beyanname: '26341200IM000001' }, 'x')), 'Erenköy')

assert.deepEqual(m.uyarilar([], m.VARSAYILAN_MAKAM), [])
assert.deepEqual(m.uyarilar([a], m.VARSAYILAN_MAKAM), [])
const karisik = m.uyarilar([a, b], m.VARSAYILAN_MAKAM).join(' ')
assert.match(karisik, /Aynı firmanın araçları farklı gümrüklerde/)
assert.match(karisik, /antrepoya/)
assert.match(m.uyarilar([a, c], m.VARSAYILAN_MAKAM).join(' '), /Farklı firmalar.*anlaşılamadı/)
assert.match(m.uyarilar([b], m.VARSAYILAN_MAKAM).join(' '), /Muratbey gümrüğünde görünüyor/)
assert.doesNotMatch(m.uyarilar([b], 'MURATBEY GÜMRÜK MÜDÜRLÜĞÜ').join(' '), /görünüyor/)

const secim = new Set(['WBATEST000001', 'W1NTEST000002'])
assert.deepEqual(m.seciliSatirlar([a, b, c, satir(a.arac, 'a2')], secim).map((s) => s.id), ['a', 'b'])

const metin = m.topluSureMetni([a, b], { makam: m.VARSAYILAN_MAKAM, imza: '', bugun: new Date(2026, 11, 31) })
assert.match(metin, /^Tarih: 31 \/ 12 \/ 2026\n\nYEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE\n/)
assert.match(metin, /1\. Şasi No: WBA TEST-000001 · Marka \/ Model: BMW X5/)
assert.match(metin, /2\. Şasi No: W1NTEST000002 · Marka \/ Model: \.{10}/)
assert.match(metin, /Giriş Tarihi: 01\.12\.2026 · Antrepo: \.{10}/)
assert.match(metin, /76\. maddesi.*30 gün/)

const yamalar = []
await m.topluDilekceKaydet({ guncelle: async (y) => yamalar.push(y) }, [a, b], m.VARSAYILAN_MAKAM, { kim: 'deneme', simdi: 5, kayitNo: '5-abc' })
assert.equal(yamalar.length, 1)
assert.deepEqual(Object.keys(yamalar[0]), ['v2Kayit/5-abc']) // araç listeleri ve _meta yazılmaz
assert.ok(d.yamaYoluUygun('v2Kayit/5-abc'))
const kayit = yamalar[0]['v2Kayit/5-abc']
assert.equal(kayit.degisen.length, 1)
assert.doesNotMatch(JSON.stringify(kayit), /undefined|null/)
assert.match(g.degisiklikYazisi(kayit), /^Toplu süre dilekçesi: ÖRNEK · 2 araç · YEŞİLKÖY.*WBATEST000001, W1NTEST000002$/)
assert.deepEqual(d.sonradanDegisen({}, [kayit]), [])

assert.match(m.topluSureMetni([a], { makam: 'Muratbey Gümrük Müdürlüğü', imza: '', bugun: new Date(2026, 11, 31) }), /\nMURATBEY GÜMRÜK MÜDÜRLÜĞÜNE\n/)
console.log('Toplu dilekçe testleri geçti.')
