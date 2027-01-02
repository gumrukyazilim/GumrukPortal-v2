// Yazdırma: telefon yedeği koşulu, dosya adı, rapor metni ve print() yalnız tek yerden.
import { fileURLToPath } from 'node:url'
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rolldown } from 'rolldown'

async function yukle(ad) {
  const paket = await rolldown({ input: fileURLToPath(new URL(`../src/lib/${ad}.ts`, import.meta.url)) })
  const { output } = await paket.generate({ format: 'esm' })
  const hedef = new URL(`../node_modules/.tmp/yazdir-${ad}.mjs`, import.meta.url)
  mkdirSync(new URL('.', hedef), { recursive: true })
  writeFileSync(hedef, output[0].code)
  return import(hedef.href)
}
const y = await yukle('yazdir-yardim')
const o = await yukle('odemesiz-cikis')

assert.equal(y.yardimGerekli(false, true), false)
assert.equal(y.yardimGerekli(true, true), true)
assert.equal(y.yardimGerekli(false, false), true)
assert.equal(y.metinDosyaAdi('Cari Hesap Listesi'), 'Cari_Hesap_Listesi.txt')
assert.equal(y.metinDosyaAdi(' a/b:c '), 'a_b_c.txt')
assert.equal(y.metinDosyaAdi(''), 'Belge.txt')

const satir = { id: '1', firma: 'ÖRNEK', sasi: 'WBA1', arac: 'BMW', kayitTarihi: '01.01.2027', cikisTarihi: '', notlar: ['not'], g: 10, t: 20 }
const metin = o.odemesizCikisMetni(
  { kesin: [satir], belirsiz: [{ ...satir, sasi: 'WBA2' }], toplam: { g: 10, t: 20 }, aracSayisi: 1, firmaSayisi: 1 }, '', new Date(2027, 0, 2),
)
for (const parca of ['Tüm firmalar', 'WBA1', 'WBA2', 'çıkış eksik', 'UYARI', 'not']) assert.ok(metin.includes(parca), parca)

// Yazdırma tek yerden ve dokunuşun içinde yapılır; başka dosyada print() kalmasın.
const kok = fileURLToPath(new URL('../src', import.meta.url))
const cagiran = readdirSync(kok, { recursive: true })
  .map((d) => d.replaceAll('\\', '/'))
  .filter((d) => /\.tsx?$/.test(d) && /\.print\(\)/.test(readFileSync(`${kok}/${d}`, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')))
assert.deepEqual(cagiran, ['lib/yazdir.ts'])
console.log('Yazdırma: yedek paneli koşulu, dosya adı, rapor metni ve tek print() çağrısı geçti.')
