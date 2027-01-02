// Dilekçe baskı blokları: metin kaybolmaz, tarih/makam/imza doğru ayrılır.
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rolldown } from 'rolldown'

async function yukle(ad) {
  const paket = await rolldown({ input: fileURLToPath(new URL(`../src/lib/${ad}.ts`, import.meta.url)) })
  const { output } = await paket.generate({ format: 'esm' })
  const hedef = new URL(`../node_modules/.tmp/baski-${ad}.mjs`, import.meta.url)
  mkdirSync(new URL('.', hedef), { recursive: true })
  writeFileSync(hedef, output[0].code)
  return import(hedef.href)
}
const b = await yukle('dilekce-baski')
const d = await yukle('dilekce')
const s = await yukle('dilekce-sablonlari')
const t = await yukle('toplu-dilekce')

const bugun = new Date(2027, 0, 2)
const denetle = (metin, ad) => {
  const bloklar = b.dilekceBloklari(metin)
  assert.equal(bloklar.map((x) => x.metin).join('\n\n'), metin, `${ad}: metin değişti`)
  return bloklar
}
const resmi = (bloklar, ad) => {
  assert.deepEqual(bloklar.slice(0, 2).map((x) => x.tur), ['tarih', 'makam'], ad)
  assert.equal(bloklar.at(-1).tur, 'imza', ad)
  assert.equal(bloklar.filter((x) => x.tur === 'imza' || x.tur === 'makam').length, 2, ad)
}
for (const anahtar of Object.keys(s.SABLONLAR)) {
  for (const girilen of [{}, { firma: 'ÖRNEK', imza: 'A B', ceza_karar_no: '12', uzlasma_no: '34' }]) {
    resmi(denetle(d.dilekceMetni(anahtar, girilen, bugun), anahtar), anahtar)
  }
}
const toplu = t.topluSureMetni(
  [{ id: 'a', acik: true, arac: { sasi: 'WBATEST000001', firma: 'ÖRNEK', marka: 'BMW' } }],
  { makam: t.VARSAYILAN_MAKAM, imza: '', bugun },
)
resmi(denetle(toplu, 'toplu'), 'toplu')
assert.equal(denetle(toplu, 'toplu').find((x) => x.metin.startsWith('Gereğini')).tur, 'paragraf')

// Elle düzenlenmiş metinler: hiçbir karakter kaybolmaz
const elle = 'YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜNE\n\n\n<b>kalın</b> & "tırnak"\n\n  girintili\n\nSaygılarımızla,\nX\n\nEk satır\n'
const bloklar = denetle(elle, 'elle')
assert.equal(bloklar[0].tur, 'makam')
assert.equal(bloklar.at(-1).metin, 'Ek satır\n')
for (const m of ['', '\n\n', 'tek satır', 'Tarih: 1\nikinci']) denetle(m, JSON.stringify(m))

assert.ok(b.antetliMi('ŞAMNU GT LTD') && b.antetliMi('samnu gt') && !b.antetliMi('ÖRNEK') && !b.antetliMi(undefined))
assert.equal(b.dosyaAdiTemiz('Kıymet Farkı (GK 234) A/B: ?'), 'Kıymet_Farkı_(GK_234)_A_B')
console.log('Dilekçe baskısı: bloklar, metin bütünlüğü, antet ve dosya adı geçti.')
