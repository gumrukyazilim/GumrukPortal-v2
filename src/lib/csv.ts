/** Excel'in Türkçe ayarla açtığı CSV: UTF-8 BOM, `;` ayırıcı. */
function hucre(v: unknown): string {
  let s = String(v ?? '')
  // Uzun rakam dizileri (GTİP) bilimsel gösterime dönmesin; yalnız rakamdan oluştuğu için formül riski yok.
  if (/^\d{8,}$/.test(s)) return `="${s}"`
  // Formül olarak çalışabilecek metin etkisizleştirilir.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export const csvUret = (basliklar: string[], satirlar: unknown[][]) =>
  `﻿${[basliklar, ...satirlar].map((s) => s.map(hucre).join(';')).join('\r\n')}\r\n`

export const csvAdresi = (csv: string) => `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`
