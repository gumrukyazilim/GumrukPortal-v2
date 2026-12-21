import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const HATALAR: Record<string, string> = {
  'auth/invalid-email': 'E-posta adresi geçersiz.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden deneyin.',
  'auth/network-request-failed': 'İnternet bağlantısı kurulamadı.',
}

export function Giris() {
  const [hata, setHata] = useState('')
  const [bekliyor, setBekliyor] = useState(false)

  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBekliyor(true)
    setHata('')
    try {
      const { girisYap } = await import('@/data/firebase-oku')
      await girisYap(String(form.get('eposta')).trim().toLowerCase(), String(form.get('sifre')).trim())
    } catch (err) {
      const kod = (err as { code?: string }).code ?? ''
      setHata(HATALAR[kod] ?? 'E-posta veya şifre hatalı.')
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <form onSubmit={gonder} className="mx-auto mt-24 grid w-full max-w-sm gap-4 rounded-xl border bg-card p-6">
      <div>
        <h1 className="text-lg font-semibold">Giriş yapın</h1>
        <p className="text-sm text-muted-foreground">Mevcut portal hesabınızı kullanın.</p>
      </div>
      <label className="grid gap-1.5 text-sm">E-posta
        <Input name="eposta" type="email" autoComplete="username" required />
      </label>
      <label className="grid gap-1.5 text-sm">Şifre
        <Input name="sifre" type="password" autoComplete="current-password" required />
      </label>
      {hata && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{hata}</p>}
      <Button type="submit" disabled={bekliyor}>{bekliyor ? 'Giriş yapılıyor…' : 'Giriş yap'}</Button>
    </form>
  )
}
