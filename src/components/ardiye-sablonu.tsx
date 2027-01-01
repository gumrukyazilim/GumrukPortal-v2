import type { CSSProperties, ReactNode } from 'react'
import type { ArdiyeVerisi } from '../lib/ardiye'

// Portaldaki resmî ardiye tablosunun (ardiyeSablonHtml) aynısı: yatay A4, 12/15 mm kenar.
// Metin ve hücre düzeni `npm run karsilastir` ile portalın ürettiği tabloya karşı sınanır.
const HUCRE: CSSProperties = {
  border: '1px solid #000', padding: '0 5px', height: 20, fontSize: 13, fontWeight: 700, lineHeight: 1.1,
  verticalAlign: 'middle', overflow: 'hidden', overflowWrap: 'break-word',
}
const ORTA: CSSProperties = { ...HUCRE, textAlign: 'center' }
const SAG: CSSProperties = { ...HUCRE, textAlign: 'right' }
const KIRMIZI: CSSProperties = { ...ORTA, color: '#e00000' }
const IMZA: CSSProperties = { textAlign: 'center', fontSize: 13, fontWeight: 700, lineHeight: '20px', padding: 0 }
const TABLO: CSSProperties = { borderCollapse: 'collapse', tableLayout: 'fixed' }

const sayi = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 0 })
const tl = (n: number) => `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`

const Sutunlar = ({ en }: { en: number[] }) => (
  <colgroup>{en.map((g, i) => <col key={i} style={{ width: `${g}%` }} />)}</colgroup>
)

function Bilgi({ ad, children }: { ad: string; children: ReactNode }) {
  return (
    <tr>
      <td style={{ ...ORTA, height: 21 }}>{ad}</td>
      <td colSpan={4} style={{ ...HUCRE, height: 21, textAlign: 'left', paddingLeft: 3 }}>{children}</td>
    </tr>
  )
}

function EkUcret({ ad, birim, adet, tutar }: { ad: string; birim: number; adet: number; tutar: number }) {
  return (
    <tr>
      <td style={ORTA}>{ad}</td><td style={ORTA}>{sayi(birim)}</td><td style={KIRMIZI}>{adet}</td>
      <td style={SAG}>{sayi(tutar)}</td><td style={ORTA}>0%</td><td style={ORTA}>{tl(tutar)}</td>
    </tr>
  )
}

const Bos = () => <td style={HUCRE} />

export function ArdiyeSablonu({ v }: { v: ArdiyeVerisi }) {
  return (
    <div style={{ fontFamily: "Calibri,Carlito,'Segoe UI',Arial,sans-serif", padding: '12mm 15mm', color: '#000', background: '#fff' }}>
      <div style={{ width: '82.34%', boxSizing: 'border-box', border: '1px solid #000', height: 20, padding: '0 3px', fontFamily: 'Arial,Helvetica,sans-serif', fontSize: 14, fontWeight: 700, lineHeight: '18px' }}>
        ARDİYE ÜCRETİ HESAPLAMA TABLOSU
      </div>
      <table style={{ ...TABLO, marginTop: 70, width: '82.34%' }}>
        <Sutunlar en={[32.21, 22.98, 19.13, 15.39, 10.29]} />
        <tbody>
          <Bilgi ad="GİRİŞ TARİHİ:">{v.giris}</Bilgi>
          <Bilgi ad="ÇIKIŞ TARİHİ:">{v.cikis}</Bilgi>
          <Bilgi ad="TOPLAM GÜN">{v.gun}</Bilgi>
          <Bilgi ad="ARAÇ ADETİ">{v.adet}</Bilgi>
          <Bilgi ad="BEYANNAME/DİLEKÇE/ŞASE/TAKRİR NO:">{v.beyanSasi}</Bilgi>
          <Bilgi ad="İTHALATÇI FİRMA /AD SOYAD">{v.firma}</Bilgi>
          <Bilgi ad="TC/VERGİ NO :">{v.vergiNo}</Bilgi>
        </tbody>
      </table>
      <table style={{ ...TABLO, marginTop: 7, width: '100%' }}>
        <Sutunlar en={[26.52, 18.92, 15.76, 12.67, 8.47, 17.66]} />
        <tbody>
          <tr>
            <td style={ORTA}>ARDİYE ÜCRETİ</td><td style={ORTA}>TUTAR</td><td style={ORTA}>GÜN</td><Bos />
            <td style={ORTA}>KDV</td><td style={ORTA}>TOPLAM</td>
          </tr>
          {v.bantlar.map((b) => (
            <tr key={b.etiket}>
              <td style={ORTA}>{b.etiket}</td><td style={ORTA}>{sayi(b.birim)}</td><td style={ORTA}>{b.gun}</td>
              <td style={SAG}>{sayi(b.tutar)}</td><Bos /><Bos />
            </tr>
          ))}
          <tr><td style={ORTA}>TOPLAM</td><Bos /><td style={KIRMIZI}>ADET</td><Bos /><Bos /><td style={ORTA}>{tl(v.toplam)}</td></tr>
          <EkUcret ad="ARAÇ GİRİŞ ÇIKIŞ ÜCRETİ" birim={v.girisBirim} adet={0} tutar={0} />
          <EkUcret ad="YÜKLEME-BOŞALTMA" birim={v.yuklemeBirim} adet={0} tutar={0} />
          <tr><td style={KIRMIZI}>KDV</td><Bos /><Bos /><Bos /><td style={ORTA}>0%</td><td style={ORTA}>{tl(0)}</td></tr>
          <tr><td style={ORTA}>TOPLAM</td><Bos /><Bos /><Bos /><Bos /><td style={ORTA}>{tl(v.toplam)}</td></tr>
        </tbody>
      </table>
      <table style={{ ...TABLO, marginTop: 45, width: '47.4%', marginLeft: '26.52%' }}>
        <Sutunlar en={[39.9, 33.3, 26.8]} />
        <tbody>
          <tr><td style={IMZA}>DÜZENLEYEN</td><td style={IMZA}>TAHSİLATI YAPAN</td><td style={IMZA}>ALINDI NO:</td></tr>
          <tr><td style={{ ...IMZA, paddingTop: 6 }}>Ali Yüksel</td><td style={{ ...IMZA, paddingTop: 6 }}>Damla Koç</td><td /></tr>
          <tr><td style={IMZA}>Ambar Memuru</td><td style={IMZA}>Satış Memuru</td><td /></tr>
          <tr><td style={IMZA}>{v.imzaTarih}</td><td style={IMZA}>{v.imzaTarih}</td><td /></tr>
        </tbody>
      </table>
    </div>
  )
}
