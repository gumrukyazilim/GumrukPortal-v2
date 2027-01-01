import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const yol = (p) => fileURLToPath(new URL(p, import.meta.url))
const yukle = async (ad) => {
  const paket = await rolldown({ input: yol(`../src/lib/${ad}.ts`), resolve: { alias: { '@': yol('../src') } } })
  await paket.write({ file: yol(`../node_modules/.tmp/test-${ad}.mjs`), format: 'esm' })
  return import(new URL(`../node_modules/.tmp/test-${ad}.mjs`, import.meta.url).href)
}
const t = await yukle('toplu-ardiye')
const ardiye = await yukle('ardiye')
const arac = await yukle('arac')

const bugun = new Date(2027, 0, 1)
const satirla = (kayitlar) => kayitlar.map((d, i) => arac.satirYap(d, i, ardiye.YEDEK_TARIFE, bugun))
const k = (ek) => ({ firma: 'A', tarih: '01.12.2026', marka: 'BMW', model: 'X5', sasi: 'WBA111111', beyanname: '26341200IM001234', ...ek })

const liste = satirla([k(), k({ sasi: 'WBA222222' }), k({ firma: 'B', sasi: 'C3' }), k({ tarih: '02.12.2026', sasi: 'D4' }), k({ tarih: '', sasi: 'E5' })])
const anahtar = t.secimAnahtarlari(liste)
const sec = (...i) => new Set(i.map((n) => anahtar.get(liste[n].id)))
const hata = (...i) => t.topluArdiyeHatasi(t.seciliAraclar(liste, sec(...i)))
assert.equal(hata(0, 1), '')
assert.match(hata(0, 2), /^Seçili araçlar farklı firma veya tarihe sahip!/)
assert.match(hata(0, 3), /^Seçili araçlar farklı/)
assert.equal(hata(0, 4), 'Geliş tarihi girilmemiş!')
// Kayıt sırası, seçme sırasından bağımsız
assert.deepEqual(t.seciliAraclar(liste, sec(1, 0)).map((s) => s.arac.sasi), ['WBA111111', 'WBA222222'])
// Yeni kayıt başa eklenince seçim aynı araçta kalır
const yeni = satirla([k({ sasi: 'YENI' }), ...liste.map((s) => s.arac)])
assert.deepEqual(t.seciliAraclar(yeni, sec(1)).map((s) => s.arac.sasi), ['WBA222222'])
// Şasisiz ve birbirinin aynı iki kayıt ayrı seçilir
const ayni = satirla([k({ sasi: '' }), k({ sasi: '' })])
assert.equal(t.seciliAraclar(ayni, new Set([t.secimAnahtarlari(ayni).get(ayni[1].id)])).length, 1)
// Kapalı araç seçimden düşer
const kapali = satirla([k({ evrak: 'Kapalı' })])
assert.equal(kapali[0].acik, false)
assert.equal(t.seciliAraclar(kapali, new Set(t.secimAnahtarlari(kapali).values())).length, 0)

const ikili = t.seciliAraclar(liste, sec(0, 1))
const v = ardiye.ardiyeVerisi(ikili.map((s) => s.arac), ikili[0].gecenGun, ardiye.YEDEK_TARIFE, bugun, '123')
const tek = ardiye.ardiyeVerisi(ikili[0].arac, ikili[0].gecenGun, ardiye.YEDEK_TARIFE, bugun, '123')
assert.deepEqual([v.adet, v.toplam, tek.adet], [2, tek.toplam * 2, 1])
assert.deepEqual(v.bantlar.map((b) => [b.birim, b.tutar]), tek.bantlar.map((b) => [b.birim, b.tutar * 2]))
assert.equal(v.beyanSasi, 'IM-1234 / ŞASE-111111   IM-1234 / ŞASE-222222')
assert.equal(v.dosyaAdi, 'WBA111111_ve_digerleri_Ardiye_Hesap_Tablosu')
const metin = t.topluArdiyeMetni(ikili, ardiye.YEDEK_TARIFE, bugun, false)
assert.match(metin, /Araç Adedi: 2/)
assert.match(metin, new RegExp(`TOPLAM ARDİYE: ${v.toplam.toLocaleString('tr-TR')}`))
console.log('Toplu ardiye: seçim kuralları, sıra, toplam ve metin geçti.')
