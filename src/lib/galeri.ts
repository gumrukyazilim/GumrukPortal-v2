/** Büyütülmüş evrak görünümünde gezinme. Seçim sıra numarasıyla değil dosya kimliğiyle tutulur. */

/** `yon` kadar ilerideki kimlik; baştan sona döner. Seçili dosya listede yoksa null. */
export function komsu(kimlikler: string[], secili: string, yon: 1 | -1): string | null {
  const i = kimlikler.indexOf(secili)
  return i < 0 ? null : kimlikler[(i + yon + kimlikler.length) % kimlikler.length]
}

const ESIK = 50

/** Parmak sola giderse sonraki (1), sağa giderse önceki (-1). Kısa veya dikeye yakın hareket sayılmaz. */
export function kaydirmaYonu(dx: number, dy: number): 1 | -1 | 0 {
  if (Math.abs(dx) < ESIK || Math.abs(dx) < Math.abs(dy) * 1.5) return 0
  return dx < 0 ? 1 : -1
}
