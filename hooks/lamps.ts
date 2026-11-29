import type { NixieReading } from '../types'
import { EFFECTS_CSS, at, crackle, isOverheated, place, smoke, stretched } from './effects'
import type { Motion, Transition } from './effects'

const SCALE = 0.7
export const HEIGHT = Math.round(108 * SCALE)

const TUBE = 48
/** На каких долях ширины стоят три лампы */
const SHARES = [22, 50, 78]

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

const glow = (
  x: number,
  ch: string,
  color: string,
  extra = '',
  core = '#fff1da',
): string => {
  const size = ch === '%' ? 28 : 42
  const text = (more: string) =>
    `<text x="${x + 24}" y="${ch === '%' ? 50 : 55}" font-size="${size}" ${more}>${ch}</text>`

  return (
    `<g ${extra}>` +
    text(`fill="none" stroke="#ff5a00" stroke-width="7" stroke-opacity="0.55" filter="url(#blur)"`) +
    text(`fill="none" stroke="${color}" stroke-width="2.4" filter="url(#soft)"`) +
    text(`fill="${core}"`) +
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

/** Прогрев лампы: тусклая красная нить, за ней полное свечение */
const warming = (x: number, index: number, ch: string, lit: string, transition: Transition): string => {
  const start = index * 0.25

  return (
    `<g class="ember" ${at(transition, start)}>` +
    glow(x, ch, '#c22a0a', '', '#e8521c') +
    `</g>` +
    `<g class="ignite" ${at(transition, start)}>${lit}</g>`
  )
}

/** Смена цифры: старая гаснет, мелькают другие катоды, загорается новая */
const swapping = (
  x: number,
  old: string,
  lit: string,
  color: string,
  transition: Transition,
): string => {
  const cathodes = [7, 2, 5, 0]
    .map(
      (digit, step) =>
        `<g class="cathode" ${at(transition, 0.14 + step * 0.1)}>${glow(x, String(digit), color)}</g>`,
    )
    .join('')

  return (
    `<g class="leave" ${at(transition, 0)}>${glow(x, old, color)}</g>` +
    cathodes +
    `<g class="arrive" ${at(transition, 0.54)}>${lit}</g>`
  )
}

const tube = (
  index: number,
  ch: string,
  color: string,
  isRolling: boolean,
  { isWorking, transition }: Motion,
): string => {
  const x = -TUBE / 2
  const shape = `M${x} 76 V28 A24 24 0 0 1 ${x + TUBE} 28 V76 Z`
  const steady = glow(
    x,
    ch,
    color,
    isWorking
      ? `class="busy" style="animation-delay:-${(index * 0.37).toFixed(2)}s"`
      : `class="flicker" style="animation-delay:-${index * 1.7}s"`,
  )
  const old =
    transition && transition.from !== null ? charsOf(transition.from)[index] : undefined
  const lit =
    isRolling && ch !== '%'
      ? rolling(x, index, color)
      : transition && transition.from === null
        ? warming(x, index, ch, steady, transition)
        : transition && old !== undefined && old !== ch
          ? swapping(x, old, steady, color, transition)
          : steady
  const pulse = isWorking
    ? `<ellipse class="breathe" style="animation-delay:-${(index * 0.5).toFixed(2)}s" cx="${x + 24}" cy="46" rx="26" ry="34" fill="url(#heat)"/>`
    : ''

  return (
    `<ellipse cx="${x + 24}" cy="48" rx="32" ry="40" fill="url(#halo)"/>` +
    `<path d="${shape}" fill="url(#glassBack)"/>` +
    pulse +
    `<path d="${shape}" fill="url(#mesh)"/>` +
    `<text x="${x + 24}" y="55" font-size="42" fill="#ffaa6e" fill-opacity="0.12">8</text>` +
    lit +
    `<path d="${shape}" fill="url(#glassFront)" stroke="#d6e4f5" stroke-opacity="0.42"/>` +
    `<rect x="${x + 7}" y="13" width="5" height="52" rx="2.5" fill="url(#shine)"/>` +
    `<rect x="${x + TUBE - 8}" y="24" width="2" height="40" rx="1" fill="#ffffff" fill-opacity="0.22"/>`
  )
}

/** Золотая полоска занимает percent процентов дорожки и подрастает, а не прыгает */
const goldBar = (percent: number, transition: Transition | undefined): string => {
  if (percent <= 0) return ''
  const rect = (more: string) =>
    `<rect x="0" y="0" width="${percent}%" height="${6 * SCALE}" rx="2" fill="url(#gold)" ${more}/>`
  if (!transition) return rect('')

  return (
    `<style>@keyframes grow{from{width:${transition.from ?? 0}%}}</style>` +
    rect(`class="grow" ${at(transition, 0.1)}`)
  )
}

const fumes = (): string =>
  SHARES.map((share, i) => place(share, SCALE, smoke((i - 1) * 4, 30, 27, i * 1.1))).join('') +
  place(SHARES[0]!, SCALE, crackle(17, 17, 0)) +
  place(SHARES[2]!, SCALE, crackle(-9, 22, 1.9))

export const lampsSvg = (reading: NixieReading, motion: Motion = {}): string => {
  const { percent, isCompacting } = reading
  const color = percent !== null && percent >= 85 ? '#ff6a3d' : '#ffb45c'
  const tubes = charsOf(percent)
    .map((ch, index) =>
      place(
        SHARES[index]!,
        SCALE,
        tube(index, ch, color, isCompacting, {
          ...motion,
          isWorking: motion.isWorking === true && !isCompacting && percent !== null,
        }),
      ),
    )
    .join('')

  return stretched(
    HEIGHT,
    `<style>` +
    `text{font-family:'Helvetica Neue',Arial,sans-serif;font-weight:300;text-anchor:middle}` +
    `.flicker{animation:flicker 5.3s steps(1) infinite}` +
    `@keyframes flicker{0%{opacity:1}91%{opacity:.7}92%{opacity:1}96%{opacity:.82}97%{opacity:1}}` +
    `.roll{opacity:0;animation:roll .7s steps(1) infinite}` +
    `@keyframes roll{0%{opacity:1}10%{opacity:0}}` +
    `.breathe{opacity:0;animation:breathe 1.6s ease-in-out infinite}` +
    `@keyframes breathe{0%,100%{opacity:0}50%{opacity:1}}` +
    `.leave{opacity:0;animation:leave .16s ease-out both}` +
    `@keyframes leave{0%{opacity:1}100%{opacity:0}}` +
    `.cathode{opacity:0;animation:cathode .1s steps(1)}` +
    `@keyframes cathode{0%,100%{opacity:.9}}` +
    `.arrive{animation:arrive .3s ease-in both}` +
    `@keyframes arrive{0%{opacity:0}100%{opacity:1}}` +
    `.grow{animation:grow .8s ease-out both}` +
    EFFECTS_CSS +
    `</style>` +
    `<defs>` +
    `<filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>` +
    `<filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.3"/></filter>` +
    `<radialGradient id="halo"><stop offset="0" stop-color="#ff6e14" stop-opacity="0.3"/><stop offset="1" stop-color="#ff6e14" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="glassBack" cx="0.5" cy="0.58" r="0.7"><stop offset="0" stop-color="#4a1d08"/><stop offset="0.6" stop-color="#1d0e08"/><stop offset="1" stop-color="#121113"/></radialGradient>` +
    `<linearGradient id="glassFront" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bed7ff" stop-opacity="0.22"/><stop offset="0.22" stop-color="#bed7ff" stop-opacity="0"/><stop offset="0.8" stop-color="#bed7ff" stop-opacity="0"/><stop offset="1" stop-color="#bed7ff" stop-opacity="0.2"/></linearGradient>` +
    `<radialGradient id="heat"><stop offset="0" stop-color="#ff8a1f" stop-opacity="0.7"/><stop offset="0.55" stop-color="#ff6e14" stop-opacity="0.3"/><stop offset="1" stop-color="#ff6e14" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.65"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.04"/></linearGradient>` +
    `<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7850"/><stop offset="0.16" stop-color="#63442a"/><stop offset="0.7" stop-color="#3a2513"/><stop offset="1" stop-color="#22150a"/></linearGradient>` +
    `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="0.45" stop-color="#ffbd2e"/><stop offset="1" stop-color="#a86000"/></linearGradient>` +
    `<pattern id="mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L6 6M6 0L0 6" stroke="#ffd2aa" stroke-opacity="0.11" stroke-width="0.8"/></pattern>` +
    `</defs>` +
    `<ellipse cx="50%" cy="${102 * SCALE}" rx="48%" ry="3.5" fill="#000000" fill-opacity="0.35"/>` +
    tubes +
    `<rect x="0" y="${76 * SCALE}" width="100%" height="${24 * SCALE}" rx="4" fill="url(#wood)"/>` +
    `<rect x="0.8%" y="${77 * SCALE}" width="98.4%" height="1" fill="#ffebc8" fill-opacity="0.45"/>` +
    `<svg x="4%" y="${85 * SCALE}" width="92%" height="${6 * SCALE}">` +
    `<rect width="100%" height="100%" rx="2" fill="#170e06"/>` +
    goldBar(percent ?? 0, motion.transition) +
    `</svg>` +
    (isOverheated(reading) ? fumes() : ''),
  )
}
