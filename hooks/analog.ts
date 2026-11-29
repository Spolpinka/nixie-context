import type { NixieReading } from '../types'
import { EFFECTS_CSS, at, crackle, isOverheated, place, smoke, stretched } from './effects'
import type { Motion, Transition } from './effects'

const SCALE = 0.85
export const ANALOG_HEIGHT = Math.round(64 * SCALE)

const COUNT = 10
const TUBE = 22

/** Насколько разогрета лампа с номером index: каждая отвечает за свои 10% */
export const heatOf = (percent: number | null, index: number): number =>
  Math.min(1, Math.max(0, (percent ?? 0) / 10 - index))

/** Янтарная зона до 70%, оранжевая до 80%, дальше красная */
const zoneOf = (index: number) => {
  if (index < 7) return { wire: '#ffb45c', halo: '#ff7a14' }
  if (index < 8) return { wire: '#ff8f3d', halo: '#ff5a00' }
  return { wire: '#ff6a3d', halo: '#ff2a00' }
}

/** Прогрев по очереди слева направо или плавный разогрев от прежнего накала */
const warming = (index: number, lit: string, ember: string, transition: Transition): string => {
  const start = index * 0.12

  return (
    `<g class="ember" ${at(transition, start)}>${ember}</g>` +
    `<g class="ignite" ${at(transition, start)}>${lit}</g>`
  )
}

/** Лампа меняет накал плавно: анимация идёт от прежней яркости к той, что в атрибуте */
const reheating = (index: number, target: string, from: string, transition: Transition) => ({
  style: `<style>@keyframes heat${index}{from{opacity:${from}}}</style>`,
  attributes:
    `opacity="${target}" class="reheat" ` +
    `style="animation-name:heat${index};animation-delay:${(0.1 - transition.age).toFixed(2)}s"`,
})

const opacityOf = (heat: number): string =>
  // Едва начатая лампа всё равно должна заметно тлеть
  heat > 0 ? (0.2 + 0.8 * heat).toFixed(2) : '0'

const lamp = (
  index: number,
  percent: number | null,
  isCompacting: boolean,
  { isWorking, transition }: Motion,
): string => {
  const x = -TUBE / 2
  const mid = x + TUBE / 2
  const shape = `M${x} 46 V19 A11 11 0 0 1 ${x + TUBE} 19 V46 Z`
  const coil =
    `M${mid - 4} 46 V35 L${mid - 5} 31 L${mid + 5} 28 L${mid - 5} 25 ` +
    `L${mid + 5} 22 L${mid - 5} 19 L${mid + 4} 16 V46`
  const wire = (more: string) =>
    `<path d="${coil}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
  const heat = isCompacting ? 1 : heatOf(percent, index)
  const { wire: color, halo } = zoneOf(index)
  const target = opacityOf(heat)
  const motion = isCompacting
    ? `class="wave" style="animation-delay:${(index * 0.09 - 0.9).toFixed(2)}s"`
    : isWorking
      ? `class="busy" style="animation-delay:-${(index * 0.23).toFixed(2)}s"`
      : `class="flicker" style="animation-delay:-${(index * 1.3).toFixed(1)}s"`

  const isWarming = transition !== undefined && transition.from === null
  const was =
    transition && transition.from !== null ? opacityOf(heatOf(transition.from, index)) : target
  const change =
    transition && was !== target ? reheating(index, target, was, transition) : undefined
  const light = (attributes: string) =>
    `<g ${attributes}><g ${motion}>` +
    `<ellipse cx="${mid}" cy="28" rx="15" ry="21" fill="${halo}" fill-opacity="0.34" filter="url(#blur)"/>` +
    wire(`stroke="${halo}" stroke-width="4.5" stroke-opacity="0.8" filter="url(#soft)"`) +
    wire(`stroke="${color}" stroke-width="1.8"`) +
    wire(`stroke="#fff1da" stroke-width="0.7"`) +
    `</g></g>`
  const ember =
    wire(`stroke="#7a1204" stroke-width="4" stroke-opacity="0.8" filter="url(#soft)"`) +
    wire(`stroke="#d8340c" stroke-width="1.2"`)

  const glow = change
    ? change.style + light(change.attributes)
    : heat <= 0
      ? ''
      : isWarming
        ? warming(index, light(`opacity="${target}"`), ember, transition)
        : light(`opacity="${target}"`)

  return (
    `<path d="${shape}" fill="url(#glassBack)"/>` +
    wire(`stroke="#8a6a55" stroke-opacity="0.5" stroke-width="0.9"`) +
    glow +
    `<path d="${shape}" fill="url(#glassFront)" stroke="#d6e4f5" stroke-opacity="0.42" stroke-width="0.8"/>` +
    `<rect x="${x + 3.5}" y="15" width="2.5" height="25" rx="1.25" fill="url(#shine)"/>`
  )
}

/** На какой доле ширины стоит лампа */
const shareOf = (index: number): number => (index + 0.5) * (100 / COUNT)

/** Дым и треск над теми красными лампами, что уже горят */
const fumes = (percent: number | null): string =>
  [7, 8, 9]
    .filter(index => heatOf(percent, index) > 0)
    .map(index => place(shareOf(index), SCALE, smoke(0, 21, 18, index * 1.15)))
    .join('') + place(shareOf(8), SCALE, crackle(-5, 12, 0.8))

export const analogSvg = (reading: NixieReading, motion: Motion = {}): string => {
  const { percent, isCompacting } = reading
  const isThinking = motion.isWorking === true && !isCompacting
  const lamps = Array.from({ length: COUNT }, (_, index) =>
    place(
      shareOf(index),
      SCALE,
      lamp(index, percent, isCompacting, { ...motion, isWorking: isThinking }),
    ),
  ).join('')

  return stretched(
    ANALOG_HEIGHT,
    `<style>` +
    `.flicker{animation:flicker 5.3s steps(1) infinite}` +
    `@keyframes flicker{0%{opacity:1}91%{opacity:.7}92%{opacity:1}96%{opacity:.82}97%{opacity:1}}` +
    `.wave{animation:wave .9s ease-in-out infinite}` +
    `@keyframes wave{0%,100%{opacity:.1}35%{opacity:1}}` +
    `.reheat{animation-duration:.9s;animation-timing-function:ease-out;animation-fill-mode:both}` +
    EFFECTS_CSS +
    `</style>` +
    `<defs>` +
    `<filter id="blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>` +
    `<filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.4"/></filter>` +
    `<radialGradient id="glassBack" cx="0.5" cy="0.58" r="0.7"><stop offset="0" stop-color="#2a150b"/><stop offset="1" stop-color="#121113"/></radialGradient>` +
    `<linearGradient id="glassFront" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bed7ff" stop-opacity="0.24"/><stop offset="0.25" stop-color="#bed7ff" stop-opacity="0"/><stop offset="0.78" stop-color="#bed7ff" stop-opacity="0"/><stop offset="1" stop-color="#bed7ff" stop-opacity="0.2"/></linearGradient>` +
    `<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.04"/></linearGradient>` +
    `<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7850"/><stop offset="0.18" stop-color="#63442a"/><stop offset="0.7" stop-color="#3a2513"/><stop offset="1" stop-color="#22150a"/></linearGradient>` +
    `</defs>` +
    `<ellipse cx="50%" cy="${60 * SCALE}" rx="48%" ry="3" fill="#000000" fill-opacity="0.35"/>` +
    lamps +
    (isOverheated(reading) ? fumes(percent) : '') +
    `<rect x="0" y="${46 * SCALE}" width="100%" height="${13 * SCALE}" rx="3" fill="url(#wood)"/>` +
    `<rect x="0.5%" y="${47 * SCALE}" width="99%" height="1" fill="#ffebc8" fill-opacity="0.45"/>`,
  )
}
