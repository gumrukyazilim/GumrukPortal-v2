// Salt okunur kilidinin kendisini sınar: yazma denemeleri yakalanmalı, izinli okuma geçmeli.
import { readFileSync } from 'node:fs'
import { denetle, htmlDenetle } from './kontrol.mjs'

const K = 'data/kaynak.ts'
const GAS = 'https://script.google.com/macros/s/ORNEK_kimlik-1/exec'
const G = 'components/evrak-galerisi.tsx'
const Y = 'data/firebase-yaz.ts'
const ONIZLEME = 'https://drive.google.com/thumbnail?id='
const R = 'data/onizleme.ts'
const RU = `const U = '${GAS}'\n`
const RESIM_ISTEGI = `fetch(U, { method: 'POST', body: JSON.stringify({ token, id, en }) })`
const OKU = `const U = '${GAS}?action=tarifeGetir'\n`

const YASAK = {
  'firebase set': [`import { set } from 'firebase/database'`],
  'firebase takma ad': [`import { update as get } from 'firebase/database'`],
  'firebase tümü': [`import * as f from 'firebase/database'`],
  'firebase yeniden dışa aktarma': [`export * from 'firebase/database'`],
  'firebase dinamik': [`import('firebase/database')`],
  'firebase storage': [`import { uploadBytes } from 'firebase/storage'`],
  'firebase iç paket': [`import { set } from '@firebase/database'`],
  'firebase hesap açma': [`import { createUserWithEmailAndPassword } from 'firebase/auth'`],
  'webhook gönderimi': [`fetch('https://ornek.example.net/webhook/basvuru', { method: 'POST' })`],
  'GAS mail gönderimi': [`const U = '${GAS}?action=sendTseMail'\nfetch(U)`, K],
  'firebase REST': [`const a = 'https://gumruk-portal-default-rtdb.europe-west1.firebasedatabase.app/x.json'`],
  'GAS yazma eylemi': [`const U = '${GAS}?action=tarifeKaydet'\nfetch(U)`, K],
  'GAS ek parametre': [`const U = '${GAS}?action=tarifeGetir&sil=1'\nfetch(U)`, K],
  'GAS eylemsiz': [`const U = '${GAS}'\nfetch(U)`, K],
  'GAS POST': [`${OKU}fetch(U, { method: 'POST' })`, K],
  'GAS gövde': [`${OKU}fetch(U, { signal, body: x })`, K],
  'GAS ayar değişkeni': [`${OKU}fetch(U, ayar)`, K],
  'GAS ayar yayma': [`${OKU}fetch(U, { ...ayar })`, K],
  'GAS adres birleştirme': [`${OKU}fetch(U + '&x=1')`, K],
  'GAS şablon metin': [`${OKU}fetch(\`\${U}&x=1\`)`, K],
  'GAS başka dosyada': [`${OKU}fetch(U)`, 'lib/x.ts'],
  'GAS bağlantı': [`const x = <a href="${GAS}?action=sil">Sil</a>`],
  'GAS pencere': [`window.open('${GAS}?action=sil')`],
  'GAS parçalı adres': [`const a = 'script.google' + '.com'`],
  'fetch takma ad': [`${OKU}const f = fetch\nf(U)`, K],
  'window.fetch': [`${OKU}window.fetch(U)`, K],
  "window['fetch']": [`window['fetch'](x)`],
  'dolaylı erişim': [`window['fe' + 'tch'](x)`],
  'fetch ayrıştırma': [`const { fetch: f } = window`],
  'yerel const fetch adresi': [`function a(U) { fetch(U) }`, K],
  XMLHttpRequest: [`new XMLHttpRequest()`],
  sendBeacon: [`navigator.sendBeacon('/x', y)`],
  WebSocket: [`new WebSocket(x)`],
  Image: [`new Image().src = x`],
  'script ekleme': [`document.createElement('script')`],
  innerHTML: [`el.innerHTML = x`],
  dangerouslySetInnerHTML: [`const x = <div dangerouslySetInnerHTML={{ __html: y }} />`],
  'form action': [`const x = <form action={y} />`],
  iframe: [`const x = <iframe src={y} />`],
  img: [`const x = <img src={y} />`],
  'galeride serbest img': [`const x = <img src={y} />`, G],
  'galeride başka adres': [`const x = <img src={\`https://drive.google.com/uc?id=\${y}\`} />`, G],
  'galeride yayma': [`const x = <img {...y} src={\`${ONIZLEME}\${id}\`} />`, G],
  'galeride srcSet': [`const x = <img srcSet={y} src={\`${ONIZLEME}\${id}\`} />`, G],
  'önizleme başka dosyada': [`const x = <img src={\`${ONIZLEME}\${id}\`} />`],
  eval: [`eval(x)`],
  'başka sunucu': [`const a = 'https://baska-sunucu.com/api'`],
  'protokolsüz adres': [`const a = '//baska-sunucu.com/api'`],
  'gizli düğüm': [`onValue(ref(db, 'gizli_firma'), f)`],
  'gizli düğüm şablon': [`ref(db, \`gizli_firma/\${x}\`)`],
  'şifre alanı': [`const x = <p>{meta.sifre}</p>`],
  'şifre ayrıştırma': [`const { kullaniciAdi: k } = meta`],
  'şifre köşeli': [`meta['sifre']`],
  axios: [`import axios from 'axios'`],
  'yazma dosyasında set': [`import { set } from 'firebase/database'`, Y],
  'yazma dosyasında remove': [`import { remove } from 'firebase/database'`, Y],
  'yazma dosyasında push': [`import { push } from 'firebase/database'`, Y],
  'yazma dosyasında takma ad': [`import { update as yama } from 'firebase/database'`, Y],
  'yazma dışa aktarma': [`import { update } from 'firebase/database'\nexport { update }`, Y],
  'yazma başka ada': [`import { update } from 'firebase/database'\nexport const u = update`, Y],
  'yazma yeniden dışa aktarma': [`export { update } from 'firebase/database'`, Y],
  'başka dosyada runTransaction': [`import { runTransaction } from 'firebase/database'`, 'data/baska.ts'],
  'değişken import': [`import(x)`],
  'resim isteği başka dosyada': [`${RU}${RESIM_ISTEGI}`, K],
  'resim isteği ek alan': [`${RU}fetch(U, { method: 'POST', body: JSON.stringify({ token, id, en, veri }) })`, R],
  'resim isteği serbest gövde': [`${RU}fetch(U, { method: 'POST', body: x })`, R],
  'resim isteği başka yöntem': [`${RU}fetch(U, { method: 'PUT', body: JSON.stringify({ token, id, en }) })`, R],
  'resim isteği başka sunucu': [`const U = 'https://ornek.example.net/x'\n${RESIM_ISTEGI}`, R],
  'resim isteği parametreli adres': [`const U = '${GAS}?action=sil'\n${RESIM_ISTEGI}`, R],
  'resim dışarıdan adres': [`const x = <img src={\`https://ornek.example.net/\${id}\`} alt="" />`, G],
}
const IZINLI = {
  'küçük resim isteği': [`${RU}${RESIM_ISTEGI}`, R],
  'veri resmi': [`const x = <img src={\`data:image/\${tip};base64,\${veri}\`} alt="" />`, G],
  'tarife okuma': [`${OKU}fetch(U)`, K],
  'tarife okuma + iptal': [`${OKU}fetch(U, { signal: iptal.signal })`, K],
  'yazma dosyasında koşullu yazma': [`import { get, ref, runTransaction, update } from 'firebase/database'\nrunTransaction(a, f)\nupdate(a, b)`, Y],
  'firebase okuma': [`import { get, getDatabase, onValue, ref } from 'firebase/database'`],
  'veriden bağlantı': [`const x = <a href={evrakLink}>Klasör</a>`],
  'galeri önizlemesi': [`const x = <img src={\`${ONIZLEME}\${id}&sz=w300\`} alt="" />`, G],
  'whatsapp bağlantısı': [`const x = <a href={\`https://api.whatsapp.com/send?text=\${m}\`}>Paylaş</a>`],
  'form onSubmit': [`const x = <form onSubmit={gonder} />`],
  'portal bağlantısı': [`window.open('https://gumrukyazilim.github.io/GumrukPortal/')`],
}

const hatalar = []
for (const [ad, [kod, dosya = 'x.tsx']] of Object.entries(YASAK)) if (!denetle(kod, dosya).length) hatalar.push(`KAÇTI: ${ad}`)
for (const [ad, [kod, dosya = 'x.tsx']] of Object.entries(IZINLI)) {
  const s = denetle(kod, dosya)
  if (s.length) hatalar.push(`YANLIŞ ALARM: ${ad} → ${s.join('; ')}`)
}
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
for (const ek of [`<script src="https://x.com/a.js"></script>`, `<script>fetch(x)</script>`, `<iframe src="/x"></iframe>`]) {
  if (!htmlDenetle(html + ek).length) hatalar.push(`KAÇTI: html ${ek}`)
}
if (hatalar.length) {
  console.error(hatalar.join('\n'))
  process.exit(1)
}
console.log(`Kilit sınaması: ${Object.keys(YASAK).length + 3} yasak deneme yakalandı, ${Object.keys(IZINLI).length} izinli kullanım geçti.`)
