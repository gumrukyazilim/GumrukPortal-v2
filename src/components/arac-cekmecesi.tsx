import type { ReactNode } from 'react'
import { Check, ExternalLink, FolderOpen, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { KADEME_ARALIK, sicramayaKalan } from '@/lib/ardiye'
import { evrakDurumlari, type AracSatiri } from '@/lib/arac'
import { guvenliLink, kiymetGoster, paraYaz, sayiOku, tarihGoster } from '@/lib/bicim'
import { KADEME_TON, kalanGunMetni, kalanGunTonu } from '@/lib/renk'
import { DurumRozeti, KademeCubugu, Rozet, TseRozeti } from './rozet'
import { SasiNo } from './sasi-no'

function Bolum({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section className="border-t px-5 py-4">
      <h3 className="mb-3 text-xs font-medium text-muted-foreground">{baslik}</h3>
      {children}
    </section>
  )
}

function Satir({ ad, children }: { ad: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="shrink-0 text-muted-foreground">{ad}</dt>
      <dd className="text-right break-words tabular-nums">{children || '—'}</dd>
    </div>
  )
}

const VERGILER = [
  ['gvm', 'Gümrük vergisi matrahı'],
  ['gv', 'Gümrük vergisi'],
  ['emy', 'Ek mali yükümlülük'],
  ['trt', 'TRT bandrol'],
  ['kdvm', 'KDV matrahı'],
  ['kdvTutari', 'KDV'],
] as const

const BELGELER = [
  ['tseEgzozPdfUrl', 'Egzoz belgesi'],
  ['tseRaporPdfUrl', 'TSE raporu'],
  ['ulmPdfUrl', 'ULM raporu'],
  ['cocUrl', 'CoC'],
  ['cocTrUrl', 'CoC (Türkçe)'],
] as const

function Icerik({ satir, tarifeYedek }: { satir: AracSatiri; tarifeYedek: boolean }) {
  const d = satir.arac
  const evrakLink = guvenliLink(d.evrakLink)
  const vergiler = VERGILER.filter(([k]) => sayiOku(d[k]) !== null)
  const toplamVar = sayiOku(d.toplamVergi) !== null
  const belgeler = BELGELER.flatMap(([k, ad]) => {
    const link = guvenliLink(d[k])
    return link ? [{ ad, link }] : []
  })
  const sicrama = satir.gecenGun === null ? null : sicramayaKalan(satir.gecenGun)

  return (
    <>
      <SheetHeader className="gap-1 p-5 pr-12">
        <SheetTitle className="text-lg">
          {[d.marka, d.model].filter(Boolean).join(' ') || 'Araç'} {d.yil ? `(${d.yil})` : ''}
        </SheetTitle>
        <SheetDescription>
          {d.firma || 'Firma yok'}
        </SheetDescription>
        <SasiNo key={satir.id} sasi={d.sasi} className="text-sm" />
        <div className="mt-2 flex flex-wrap gap-2">
          <DurumRozeti satir={satir} />
          {satir.yaklasanTescil && <Rozet ton="turuncu">Tescil sınırı yaklaşıyor</Rozet>}
        </div>
      </SheetHeader>

      <div className="px-5 pb-4">
        {evrakLink ? (
          <Button asChild className="w-full">
            <a href={evrakLink} target="_blank" rel="noopener noreferrer">
              <FolderOpen /> Evrak klasörünü aç
            </a>
          </Button>
        ) : (
          <Button className="w-full" disabled>
            <FolderOpen /> Evrak klasörü bağlı değil
          </Button>
        )}
      </div>

      {satir.gecenGun !== null && (
        <Bolum baslik="Ardiye">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-2xl font-semibold tracking-tight">{paraYaz(satir.ardiye, '₺')}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {satir.gecenGun}. gün
                {sicrama === null ? ' · en yüksek kademe' : ` · ücret ${sicrama} gün sonra artacak`}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Rozet ton={KADEME_TON[satir.kademe]}>{KADEME_ARALIK[satir.kademe]}</Rozet>
              <KademeCubugu kademe={satir.kademe} />
            </div>
          </div>
          {tarifeYedek && <p className="mt-2 text-xs text-muted-foreground">Koddaki 2026 yedek tarifesiyle hesaplandı.</p>}
        </Bolum>
      )}

      <Bolum baslik="Süreler">
        <dl>
          <Satir ad="Geliş">{tarihGoster(d.tarih)}</Satir>
          {satir.ilkSureSonu && <Satir ad="İlk süre sonu">{satir.ilkSureSonu}</Satir>}
          {d.ekSure && <Satir ad="Ek süre">{tarihGoster(d.ekSure)}</Satir>}
          {d.antTarih && <Satir ad="Antrepo">{tarihGoster(d.antTarih)}</Satir>}
          {d.kiymVv && <Satir ad="Kıymete veriliş">{tarihGoster(d.kiymVv)}</Satir>}
          {d.kiymGt && <Satir ad="Kıymetten geliş">{tarihGoster(d.kiymGt)}</Satir>}
          {satir.sonGun && <Satir ad="Son gün">{satir.sonGun}</Satir>}
          {satir.kalanGun !== null && (
            <Satir ad="Kalan">
              <Rozet ton={kalanGunTonu(satir)}>
                {kalanGunMetni(satir)}
              </Rozet>
            </Satir>
          )}
          {d.kapanisTarih && <Satir ad="Kapanış">{tarihGoster(d.kapanisTarih)}</Satir>}
        </dl>
      </Bolum>

      <Bolum baslik="TSE ve belgeler">
        <dl>
          <Satir ad="TSE durumu"><TseRozeti tse={satir.tse} /></Satir>
          <Satir ad="TSE başvuru no">{d.tseBasvuruNo}</Satir>
          <Satir ad="ULM rapor no">{d.ulmRaporNo}</Satir>
          {d.tseBelgeNo && <Satir ad="TSE belge no">{d.tseBelgeNo}</Satir>}
          {d.tseOnayTarihi && <Satir ad="TSE onayı">{tarihGoster(d.tseOnayTarihi)}</Satir>}
        </dl>
        {satir.acik && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {evrakDurumlari(d).map((e) => (
              <li key={e.tip}>
                <Rozet ton={e.tamam ? 'yesil' : 'notr'}>
                  {e.tamam ? <Check className="size-3" /> : <Minus className="size-3" />}
                  {e.ad}
                  <span className="sr-only">{e.tamam ? 'tamam' : 'eksik'}</span>
                </Rozet>
              </li>
            ))}
          </ul>
        )}
        {belgeler.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {belgeler.map((b) => (
              <li key={b.ad}>
                <Button asChild variant="outline" size="sm">
                  <a href={b.link} target="_blank" rel="noopener noreferrer">{b.ad} <ExternalLink /></a>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Bolum>

      <Bolum baslik="Tutar ve vergi">
        <dl>
          <Satir ad="Fatura">{paraYaz(d.fatura, '€')}</Satir>
          {kiymetGoster(d.kiymet) && <Satir ad="Kıymet">{kiymetGoster(d.kiymet)}</Satir>}
          {d.beyanname && <Satir ad="Beyanname">{d.beyanname}</Satir>}
          {vergiler.map(([k, ad]) => <Satir key={k} ad={ad}>{paraYaz(d[k], '₺', true)}</Satir>)}
          {toplamVar && (
            <div className="mt-2 border-t pt-2 font-medium">
              <Satir ad="Toplam vergi">{paraYaz(d.toplamVergi, '₺', true)}</Satir>
            </div>
          )}
        </dl>
        {vergiler.length === 0 && !toplamVar && (
          <p className="mt-2 text-xs text-muted-foreground">Bu araç için kayıtlı vergi bilgisi yok.</p>
        )}
      </Bolum>

      <Bolum baslik="Not">
        <p className={d.not ? 'whitespace-pre-wrap' : 'text-muted-foreground'}>{d.not || 'Not eklenmemiş.'}</p>
      </Bolum>
    </>
  )
}

interface Props {
  satir: AracSatiri | null
  acik: boolean
  tarifeYedek: boolean
  onKapat: () => void
}

export function AracCekmecesi({ satir, acik, tarifeYedek, onKapat }: Props) {
  return (
    <Sheet open={acik} onOpenChange={(a) => !a && onKapat()}>
      <SheetContent className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {satir && <Icerik satir={satir} tarifeYedek={tarifeYedek} />}
      </SheetContent>
    </Sheet>
  )
}
