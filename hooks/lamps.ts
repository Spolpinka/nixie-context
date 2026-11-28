import type { NixieReading } from '../types'

export const WIDTH = 168
export const HEIGHT = 108

const TUBE = 48
const GAP = 6

export const moodOf = ({ percent, isCompacting }: NixieReading): string => {
  if (isCompacting) return 'перемотка…'
  if (percent === null) return 'ждём первый ответ'
  if (percent < 70) return 'контекст: норма'
  if (percent < 85) return 'лампы греются'
  return 'перегрев — /compact'
}

/** Что горит в трёх лампах: 07%, 46%, а на ста процентах 100 */
export const charsOf = (percent: number | null): string[] => {
  if (percent === null) return ['-', '-', '%']
  const digits = String(percent).padStart(2, '0')
  return (digits.length > 2 ? digits : `${digits}%`).split('')
}

const glow = (x: number, ch: string, color: string, extra = ''): string => {
  const size = ch === '%' ? 28 : 42
  const text = (more: string) =>
    `<text x="${x + 24}" y="${ch === '%' ? 50 : 55}" font-size="${size}" ${more}>${ch}</text>`

  return (
    `<g ${extra}>` +
    text(`fill="none" stroke="#ff5a00" stroke-width="7" stroke-opacity="0.55" filter="url(#blur)"`) +
    text(`fill="none" stroke="${color}" stroke-width="2.4" filter="url(#soft)"`) +
    text(`fill="#fff1da"`) +
    `</g>`
  )
}

/** Цифры, быстро сменяющие друг друга, пока идёт сжатие: один кадр из десяти виден */
const rolling = (x: number, lamp: number, color: string): string =>
  Array.from({ length: 10 }, (_, step) => {
    const digit = String((step * 3 + lamp * 4) % 10)
    const delay = -((10 - step) % 10) * 0.07

    return glow(x, digit, color, `class="roll" style="animation-delay:${delay.toFixed(2)}s"`)
  }).join('')

const tube = (index: number, ch: string, color: string, isRolling: boolean): string => {
  const x = index * (TUBE + GAP) + 6
  const shape = `M${x} 76 V28 A24 24 0 0 1 ${x + TUBE} 28 V76 Z`
  const lit =
    isRolling && ch !== '%'
      ? rolling(x, index, color)
      : glow(x, ch, color, `class="flicker" style="animation-delay:-${index * 1.7}s"`)

  return (
    `<ellipse cx="${x + 24}" cy="48" rx="32" ry="40" fill="url(#halo)"/>` +
    `<path d="${shape}" fill="url(#glassBack)"/>` +
    `<path d="${shape}" fill="url(#mesh)"/>` +
    `<text x="${x + 24}" y="55" font-size="42" fill="#ffaa6e" fill-opacity="0.12">8</text>` +
    lit +
    `<path d="${shape}" fill="url(#glassFront)" stroke="#d6e4f5" stroke-opacity="0.42"/>` +
    `<rect x="${x + 7}" y="13" width="5" height="52" rx="2.5" fill="url(#shine)"/>` +
    `<rect x="${x + TUBE - 8}" y="24" width="2" height="40" rx="1" fill="#ffffff" fill-opacity="0.22"/>`
  )
}

export const lampsSvg = (reading: NixieReading): string => {
  const { percent, isCompacting } = reading
  const color = percent !== null && percent >= 85 ? '#ff6a3d' : '#ffb45c'
  const bar = Math.round((144 * (percent ?? 0)) / 100)
  const tubes = charsOf(percent)
    .map((ch, index) => tube(index, ch, color, isCompacting))
    .join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
    `<style>` +
    `text{font-family:'Helvetica Neue',Arial,sans-serif;font-weight:300;text-anchor:middle}` +
    `.flicker{animation:flicker 5.3s steps(1) infinite}` +
    `@keyframes flicker{0%{opacity:1}91%{opacity:.7}92%{opacity:1}96%{opacity:.82}97%{opacity:1}}` +
    `.roll{opacity:0;animation:roll .7s steps(1) infinite}` +
    `@keyframes roll{0%{opacity:1}10%{opacity:0}}` +
    `</style>` +
    `<defs>` +
    `<filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>` +
    `<filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.3"/></filter>` +
    `<radialGradient id="halo"><stop offset="0" stop-color="#ff6e14" stop-opacity="0.3"/><stop offset="1" stop-color="#ff6e14" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="glassBack" cx="0.5" cy="0.58" r="0.7"><stop offset="0" stop-color="#4a1d08"/><stop offset="0.6" stop-color="#1d0e08"/><stop offset="1" stop-color="#121113"/></radialGradient>` +
    `<linearGradient id="glassFront" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bed7ff" stop-opacity="0.22"/><stop offset="0.22" stop-color="#bed7ff" stop-opacity="0"/><stop offset="0.8" stop-color="#bed7ff" stop-opacity="0"/><stop offset="1" stop-color="#bed7ff" stop-opacity="0.2"/></linearGradient>` +
    `<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.65"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.04"/></linearGradient>` +
    `<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7850"/><stop offset="0.16" stop-color="#63442a"/><stop offset="0.7" stop-color="#3a2513"/><stop offset="1" stop-color="#22150a"/></linearGradient>` +
    `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="0.45" stop-color="#ffbd2e"/><stop offset="1" stop-color="#a86000"/></linearGradient>` +
    `<pattern id="mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L6 6M6 0L0 6" stroke="#ffd2aa" stroke-opacity="0.11" stroke-width="0.8"/></pattern>` +
    `</defs>` +
    `<ellipse cx="84" cy="102" rx="80" ry="5" fill="#000000" fill-opacity="0.35"/>` +
    tubes +
    `<rect x="0" y="76" width="168" height="24" rx="5" fill="url(#wood)"/>` +
    `<rect x="3" y="77" width="162" height="1" fill="#ffebc8" fill-opacity="0.45"/>` +
    `<rect x="12" y="85" width="144" height="6" rx="3" fill="#170e06"/>` +
    (bar > 0
      ? `<rect x="12" y="85" width="${bar}" height="6" rx="3" fill="url(#gold)"/>`
      : '') +
    `</svg>`
  )
}
