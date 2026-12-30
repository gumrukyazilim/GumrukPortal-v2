// Derlemeden önce çalışır: v2 kaynak kodunda veri YAZABİLECEK bir yol olmadığını denetler.
// Yalnız izin verilenler geçer: Firebase okuma işlevleri ve ardiye tarifesini okuyan tek Apps Script
// adresi. Yeni bir okuma gerekirse aşağıdaki listelere bilerek eklenir.
// Kuralların kendisi scripts/kontrol-test.mjs ile sınanır.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseSync } from 'vite'

const FIREBASE = {
  'firebase/app': ['initializeApp'],
  'firebase/auth': ['getAuth', 'onAuthStateChanged', 'signInWithEmailAndPassword'],
  'firebase/database': ['get', 'getDatabase', 'onValue', 'ref'],
}
/** Ağdan okunabilecek adresler ve bunları çağırabilen dosya. Apps Script yalnız `action` ile okunur. */
/** Yazabilen tek dosya ve orada ek olarak izinli işlevler; bunlar yalnızca doğrudan çağrılabilir. */
const YAZMA = { dosya: 'data/firebase-yaz.ts', ek: ['runTransaction', 'update'] }
const OKUMA = [{ dosya: 'data/kaynak.ts', yol: /^\/macros\/s\/[\w-]+\/exec$/, action: 'tarifeGetir' }]
/**
 * Tek POST istisnası: telefonda görünmeyen Drive küçük resmini getiren Apps Script (apps-script/onizleme.gs).
 * Yalnız bu dosyadan, yalnız { method: 'POST', body: JSON.stringify({ token, id, en }) } biçiminde çağrılır.
 */
const RESIM_OKUMA = { dosya: 'data/onizleme.ts', yol: /^\/macros\/s\/[\w-]+\/exec$/, govde: ['token', 'id', 'en'] }
const SUNUCULAR = [
  'gumrukyazilim.github.io', // mevcut portala bağlantı
  'example.com', // örnek veri
  'api.whatsapp.com', // WhatsApp'ta paylaş bağlantısı
  'drive.google.com', // evrak önizlemesi ve bağlantısı
  'gumruk-portal-default-rtdb.europe-west1.firebasedatabase.app', // yalnız Firebase SDK ayarı
]
const VERITABANI = 'https://gumruk-portal-default-rtdb.europe-west1.firebasedatabase.app'

/** <img> yalnızca bu dosyada ve yalnızca Drive önizleme adresiyle kullanılabilir. */
const RESIM = { dosya: 'components/evrak-galerisi.tsx', bas: 'https://drive.google.com/thumbnail?id=' }

const YASAK_ADLAR = new Set([
  'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'RTCPeerConnection', 'Worker', 'SharedWorker',
  'Request', 'Image', 'eval', 'Function', 'importScripts', 'google',
])
const YASAK_UYELER = new Set([
  ...YASAK_ADLAR, 'fetch', 'sendBeacon', 'serviceWorker', 'createElement', 'createElementNS', 'innerHTML', 'outerHTML',
  'insertAdjacentHTML', 'write', 'writeln', 'srcdoc', 'submit', 'requestSubmit',
])
/** Firma giriş bilgileri: v2 bu düğümü okumaz, bu alanları hiçbir yerde kullanmaz. */
const GIZLI_ALANLAR = new Set(['sifre', 'kullaniciAdi', 'bilgeTc', 'gizliFirma'])
const GIZLI_DUGUM = /gizli_?firma/i

const YASAK_ETIKETLER = new Set(['script', 'iframe', 'img', 'image', 'object', 'embed', 'link', 'video', 'audio', 'source'])
const YASAK_OZELLIKLER = new Set(['dangerouslySetInnerHTML', 'action', 'formAction', 'srcDoc', 'ping'])
const GENEL_NESNELER = new Set(['window', 'globalThis', 'self', 'document', 'navigator', 'top', 'parent'])

/** Metnin içindeki her adresi denetler; izin verilmeyenleri döndürür. */
function yasakAdresler(metin, dosya) {
  const sorun = []
  for (const [ham] of metin.matchAll(/(?:https?:|wss?:)?\/\/[^\s'"`<>]+/gi)) {
    let u
    try {
      u = new URL(ham, 'https://gecersiz.invalid')
    } catch {
      sorun.push(ham)
      continue
    }
    const okuma = OKUMA.some(
      (o) =>
        o.dosya === dosya && u.protocol === 'https:' && u.hostname === 'script.google.com' && o.yol.test(u.pathname) &&
        [...u.searchParams.keys()].join() === 'action' && u.searchParams.get('action') === o.action,
    )
    if (okuma) continue
    if (dosya === RESIM_OKUMA.dosya && u.protocol === 'https:' && u.hostname === 'script.google.com' &&
      RESIM_OKUMA.yol.test(u.pathname) && !u.search && !u.hash) continue
    if (u.hostname.endsWith('firebasedatabase.app') ? ham !== VERITABANI : !SUNUCULAR.includes(u.hostname)) sorun.push(ham)
  }
  // Adresi parçalayarak kurma denemeleri
  if (!sorun.length && !/^https:\/\/script\.google\.com\//.test(metin) && /script\.google|macros\/s\/|googleusercontent|googleapis/i.test(metin)) {
    sorun.push(metin.slice(0, 80))
  }
  return sorun
}

/** Tek dosyayı denetler; sorunları "dosya:satır: açıklama" olarak döndürür. */
export function denetle(kod, dosya) {
  const sonuc = parseSync(dosya, kod)
  const satir = (n) => kod.slice(0, n.start).split('\n').length
  const sorunlar = []
  const ekle = (n, m) => sorunlar.push(`${dosya}:${satir(n)}: ${m}`)
  if (sonuc.errors.length) return [`${dosya}: çözümlenemedi (${sonuc.errors[0].message})`]

  // Dosyanın en üstündeki `const AD = 'metin'` tanımları; fetch yalnız bunlarla çağrılabilir.
  const sabitler = new Map()
  for (const n of sonuc.program.body) {
    if (n.type !== 'VariableDeclaration' || n.kind !== 'const') continue
    for (const d of n.declarations) {
      if (d.id.type === 'Identifier' && d.init?.type === 'Literal' && typeof d.init.value === 'string') sabitler.set(d.id.name, d.init.value)
    }
  }

  const izinliFetch = new Set()
  const izinliYazma = new Set()
  /** method sabit 'POST', gövde tam olarak izinli alanlar; başka hiçbir ayar yok. */
  function resimAyariUygun(ayar) {
    if (ayar?.type !== 'ObjectExpression' || ayar.properties.length !== 2) return false
    const al = (ad) => ayar.properties.find((p) => p.type === 'Property' && !p.computed && p.key.name === ad)?.value
    const govde = al('body')
    const nesne = govde?.arguments?.[0]
    return al('method')?.value === 'POST' && govde?.type === 'CallExpression' && govde.arguments.length === 1 &&
      govde.callee.object?.name === 'JSON' && govde.callee.property?.name === 'stringify' &&
      nesne?.type === 'ObjectExpression' &&
      nesne.properties.map((p) => (p.type === 'Property' && !p.computed && p.shorthand ? p.key.name : '?')).join() === RESIM_OKUMA.govde.join()
  }

  function fetchDenetle(n) {
    const [adres, ayar] = n.arguments
    const url = adres?.type === 'Identifier' ? sabitler.get(adres.name) : undefined
    if (dosya === RESIM_OKUMA.dosya) {
      if (!url?.startsWith('https://script.google.com/') || yasakAdresler(url, dosya).length || n.arguments.length !== 2 || !resimAyariUygun(ayar)) {
        return ekle(n, 'fetch burada yalnız küçük resim isteği için kullanılabilir')
      }
      return void izinliFetch.add(n.callee)
    }
    const kaynakVar = OKUMA.some((o) => o.dosya === dosya)
    if (!kaynakVar || !url?.startsWith('https://script.google.com/') || yasakAdresler(url, dosya).length) {
      return ekle(n, 'fetch yalnız izinli okuma adresini taşıyan sabitle çağrılabilir')
    }
    const ayarUygun =
      !ayar ||
      (ayar.type === 'ObjectExpression' &&
        ayar.properties.every((p) => p.type === 'Property' && !p.computed && p.key.name === 'signal'))
    if (!ayarUygun || n.arguments.length > 2) return ekle(n, 'fetch ayarında yalnız "signal" kullanılabilir (method, body vb. yasak)')
    izinliFetch.add(n.callee)
  }

  /** Adresin sabit başlangıcı yazılı olmalı; {...yayma} ve srcSet geçmez. */
  function resimUygun(n) {
    if (n.name.name !== 'img' || dosya !== RESIM.dosya) return false
    if (n.attributes.some((a) => a.type !== 'JSXAttribute' || a.name.name === 'srcSet')) return false
    const src = n.attributes.find((a) => a.name.name === 'src')?.value
    const sablon = src?.type === 'JSXExpressionContainer' ? src.expression : null
    // 'data:' adresi ağa istek göndermez.
    return sablon?.type === 'TemplateLiteral' && [RESIM.bas, 'data:image/'].includes(sablon.quasis[0].value.cooked)
  }

  function modulDenetle(n, modul, adlar) {
    if (/^(https?:)?\/\//.test(modul)) return ekle(n, `uzak modül yasak: ${modul}`)
    if (/^(axios|ky|got|superagent|jquery|node-fetch|undici|firebase-admin|@firebase\/)/.test(modul)) return ekle(n, `modül yasak: ${modul}`)
    if (modul !== 'firebase' && !modul.startsWith('firebase/')) return
    const izinli = FIREBASE[modul]
    if (!izinli) return ekle(n, `modül yasak: ${modul}`)
    if (!adlar) return ekle(n, `${modul} yalnız adıyla içe aktarılabilir`)
    const ek = dosya === YAZMA.dosya && modul === 'firebase/database' ? YAZMA.ek : []
    for (const ad of adlar) if (!izinli.includes(ad) && !ek.includes(ad)) ekle(n, `${modul} içinden "${ad}" yasak`)
    // Takma ad, denetimi atlatır.
    for (const s of n.specifiers ?? []) if (s.local && s.imported && s.local.name !== s.imported.name) ekle(n, `${modul} takma adla içe aktarılamaz`)
  }

  function gizliDenetle(n) {
    const ad = n.type === 'MemberExpression' ? n.property : ['Property', 'TSPropertySignature'].includes(n.type) ? n.key : null
    if (ad && GIZLI_ALANLAR.has(ad.name ?? ad.value)) ekle(n, `"${ad.name ?? ad.value}" alanı yasak (firma giriş bilgisi)`)
    const metin = n.type === 'Literal' ? n.value : n.type === 'TemplateElement' ? n.value.raw : null
    if (typeof metin === 'string' && GIZLI_DUGUM.test(metin)) ekle(n, 'firma giriş bilgileri düğümü okunamaz')
  }

  function gez(n, ust, anahtar) {
    if (Array.isArray(n)) return n.forEach((x) => gez(x, ust, anahtar))
    if (!n || typeof n.type !== 'string') return
    gizliDenetle(n)
    switch (n.type) {
      case 'ImportDeclaration':
        modulDenetle(n, n.source.value, n.specifiers.every((s) => s.type === 'ImportSpecifier')
          ? n.specifiers.map((s) => s.imported.name ?? s.imported.value) : null)
        return
      case 'ExportNamedDeclaration':
      case 'ExportAllDeclaration':
        if (n.source) modulDenetle(n, n.source.value, null)
        break
      case 'ImportExpression':
        if (n.source.type !== 'Literal') ekle(n, 'adresi değişken olan import() yasak')
        else modulDenetle(n, String(n.source.value), null)
        break
      case 'CallExpression':
        if (dosya === YAZMA.dosya && n.callee.type === 'Identifier' && YAZMA.ek.includes(n.callee.name)) izinliYazma.add(n.callee)
        if (n.callee.type === 'Identifier' && n.callee.name === 'fetch') fetchDenetle(n)
        break
      case 'Identifier': {
        const yalnizAd =
          (ust?.type === 'MemberExpression' && anahtar === 'property' && !ust.computed) ||
          (ust?.type === 'Property' && anahtar === 'key' && !ust.computed && !ust.shorthand) ||
          ust?.type?.startsWith('TS')
        if (yalnizAd) break
        if (dosya === YAZMA.dosya && YAZMA.ek.includes(n.name) && !izinliYazma.has(n)) ekle(n, `${n.name} yalnız doğrudan çağrılabilir`)
        if (n.name === 'fetch' && !izinliFetch.has(n)) ekle(n, 'fetch başka ada bağlanamaz veya aktarılamaz')
        if (YASAK_ADLAR.has(n.name)) ekle(n, `"${n.name}" yasak`)
        break
      }
      case 'MemberExpression': {
        const ad = n.computed ? (n.property.type === 'Literal' ? String(n.property.value) : null) : n.property.name
        if (ad !== null && YASAK_UYELER.has(ad)) ekle(n, `".${ad}" yasak`)
        if (ad === null && n.object.type === 'Identifier' && GENEL_NESNELER.has(n.object.name)) ekle(n, `${n.object.name}[…] ile dolaylı erişim yasak`)
        break
      }
      case 'ObjectPattern':
        for (const p of n.properties) if (YASAK_UYELER.has(p.key?.name ?? p.key?.value)) ekle(p, `"${p.key.name ?? p.key.value}" yasak`)
        break
      case 'JSXOpeningElement':
        if (YASAK_ETIKETLER.has(n.name.name) && !resimUygun(n)) ekle(n, `<${n.name.name}> yasak (adresi istek gönderir)`)
        break
      case 'JSXAttribute':
        if (YASAK_OZELLIKLER.has(n.name.name)) ekle(n, `"${n.name.name}" özelliği yasak`)
        break
      case 'Literal':
      case 'JSXText':
        if (typeof n.value === 'string') for (const a of yasakAdresler(n.value, dosya)) ekle(n, `izinsiz adres: ${a}`)
        break
      case 'TemplateElement':
        for (const a of yasakAdresler(n.value.cooked ?? n.value.raw, dosya)) ekle(n, `izinsiz adres: ${a}`)
        break
    }
    for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object') gez(v, n, k)
  }
  gez(sonuc.program)
  return sorunlar
}

/** index.html: satır içi betikler de aynı kurallardan geçer; dış kaynak yüklenemez. */
export function htmlDenetle(html) {
  const sorunlar = yasakAdresler(html, 'index.html').map((a) => `index.html: izinsiz adres: ${a}`)
  for (const [, nitelik, kod] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src = nitelik.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)?.[1]
    if (src && src !== '/src/main.tsx') sorunlar.push(`index.html: betik yasak: ${src}`)
    if (kod.trim()) sorunlar.push(...denetle(kod, 'index.html.js'))
  }
  if (/<(iframe|form|img|object|embed)\b|\son\w+\s*=/i.test(html)) sorunlar.push('index.html: yasak etiket veya olay niteliği')
  return sorunlar
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const kok = fileURLToPath(new URL('../src', import.meta.url))
  const dosyalar = readdirSync(kok, { recursive: true }).map((d) => d.replaceAll('\\', '/')).filter((d) => /\.[cm]?[jt]sx?$/.test(d))
  const sorunlar = dosyalar.flatMap((d) => denetle(readFileSync(join(kok, d), 'utf8'), d))
  sorunlar.push(...htmlDenetle(readFileSync(new URL('../index.html', import.meta.url), 'utf8')))
  if (sorunlar.length) {
    console.error('Yazma kilidi ihlal edildi:\n' + sorunlar.join('\n'))
    process.exit(1)
  }
  console.log(`Yazma kilidi denetimi: ${dosyalar.length} dosya ve index.html, sorun yok.`)
}
