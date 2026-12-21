// Derlemeden önce çalışır: v2 kaynak kodunda Firebase'e yazma yolu olmadığını denetler.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const kok = fileURLToPath(new URL('../src', import.meta.url))
const dosyalar = readdirSync(kok, { recursive: true }).filter((d) => /\.tsx?$/.test(d))
const IZINLI = { 'firebase/database': ['get', 'getDatabase', 'onValue', 'ref'] }
const sorunlar = []

for (const d of dosyalar) {
  const kod = readFileSync(join(kok, d), 'utf8')
  for (const [ifade, liste, modul] of kod.matchAll(/import\s+([^;'"]*?)\s+from\s+['"](firebase\/[^'"]+)['"]/g)) {
    const izinli = IZINLI[modul]
    if (modul.startsWith('firebase/firestore')) sorunlar.push(`${d}: ${ifade}`)
    if (!izinli) continue
    const adlar = liste.replace(/[{}]/g, '').split(',').map((x) => x.trim()).filter(Boolean)
    for (const ad of adlar) if (!izinli.includes(ad)) sorunlar.push(`${d}: ${modul} içinden "${ad}" yasak`)
  }
  if (/import\(\s*['"]firebase\//.test(kod)) sorunlar.push(`${d}: firebase dinamik içe aktarma yasak`)
  if (/firebasedatabase\.app[^'"]*\.json/.test(kod)) sorunlar.push(`${d}: REST erişimi yasak`)
}

if (sorunlar.length) {
  console.error('Salt okunur kuralı ihlal edildi:\n' + sorunlar.join('\n'))
  process.exit(1)
}
console.log(`Salt okunur denetimi: ${dosyalar.length} dosya, sorun yok.`)
