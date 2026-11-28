import type { NixieReading } from '../types'

export const ANALOG_WIDTH = 268
export const ANALOG_HEIGHT = 64

const COUNT = 10
const TUBE = 22
const GAP = 4

/** Насколько разогрета лампа с номером index: каждая отвечает за свои 10% */
export const heatOf = (percent: number | null, index: number): number =>
  Math.min(1, Math.max(0, (percent ?? 0) / 10 - index))

/** Янтарная зона до 70%, оранжевая до 80%, дальше красная */
const zoneOf = (index: number) => {
  if (index < 7) return { wire: '#ffb45c', halo: '#ff7a14' }
  if (index < 8) return { wire: '#ff8f3d', halo: '#ff5a00' }
  return { wire: '#ff6a3d', halo: '#ff2a00' }
}

const lamp = (index: number, percent: number | null, isCompacting: boolean): string => {
  const x = index * (TUBE + GAP) + 6
  const mid = x + TUBE / 2
  const shape = `M${x} 46 V19 A11 11 0 0 1 ${x + TUBE} 19 V46 Z`
  const coil =
    `M${mid - 4} 46 V35 L${mid - 5} 31 L${mid + 5} 28 L${mid - 5} 25 ` +
    `L${mid + 5} 22 L${mid - 5} 19 L${mid + 4} 16 V46`
  const wire = (more: string) =>
    `<path d="${coil}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
  const heat = isCompacting ? 1 : heatOf(percent, index)
  const { wire: color, halo } = zoneOf(index)
  // Едва начатая лампа всё равно должна заметно тлеть
  const opacity = (0.2 + 0.8 * heat).toFixed(2)
  const motion = isCompacting
    ? `class="wave" style="animation-delay:${(index * 0.09 - 0.9).toFixed(2)}s"`
    : `class="flicker" style="animation-delay:-${(index * 1.3).toFixed(1)}s"`

  const glow =
    heat > 0
      ? `<g opacity="${opacity}"><g ${motion}>` +
        `<ellipse cx="${mid}" cy="28" rx="15" ry="21" fill="${halo}" fill-opacity="0.34" filter="url(#blur)"/>` +
        wire(`stroke="${halo}" stroke-width="4.5" stroke-opacity="0.8" filter="url(#soft)"`) +
        wire(`stroke="${color}" stroke-width="1.8"`) +
        wire(`stroke="#fff1da" stroke-width="0.7"`) +
        `</g></g>`
      : ''

  return (
    `<path d="${shape}" fill="url(#glassBack)"/>` +
    wire(`stroke="#8a6a55" stroke-opacity="0.5" stroke-width="0.9"`) +
    glow +
    `<path d="${shape}" fill="url(#glassFront)" stroke="#d6e4f5" stroke-opacity="0.42" stroke-width="0.8"/>` +
    `<rect x="${x + 3.5}" y="15" width="2.5" height="25" rx="1.25" fill="url(#shine)"/>`
  )
}

export const analogSvg = ({ percent, isCompacting }: NixieReading): string => {
  const lamps = Array.from({ length: COUNT }, (_, index) =>
    lamp(index, percent, isCompacting),
  ).join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ANALOG_WIDTH}" height="${ANALOG_HEIGHT}" viewBox="0 0 ${ANALOG_WIDTH} ${ANALOG_HEIGHT}">` +
    `<style>` +
    `.flicker{animation:flicker 5.3s steps(1) infinite}` +
    `@keyframes flicker{0%{opacity:1}91%{opacity:.7}92%{opacity:1}96%{opacity:.82}97%{opacity:1}}` +
    `.wave{animation:wave .9s ease-in-out infinite}` +
    `@keyframes wave{0%,100%{opacity:.1}35%{opacity:1}}` +
    `</style>` +
    `<defs>` +
    `<filter id="blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>` +
    `<filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.4"/></filter>` +
    `<radialGradient id="glassBack" cx="0.5" cy="0.58" r="0.7"><stop offset="0" stop-color="#2a150b"/><stop offset="1" stop-color="#121113"/></radialGradient>` +
    `<linearGradient id="glassFront" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bed7ff" stop-opacity="0.24"/><stop offset="0.25" stop-color="#bed7ff" stop-opacity="0"/><stop offset="0.78" stop-color="#bed7ff" stop-opacity="0"/><stop offset="1" stop-color="#bed7ff" stop-opacity="0.2"/></linearGradient>` +
    `<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.04"/></linearGradient>` +
    `<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7850"/><stop offset="0.18" stop-color="#63442a"/><stop offset="0.7" stop-color="#3a2513"/><stop offset="1" stop-color="#22150a"/></linearGradient>` +
    `</defs>` +
    `<ellipse cx="134" cy="60" rx="128" ry="3.5" fill="#000000" fill-opacity="0.35"/>` +
    lamps +
    `<rect x="0" y="46" width="${ANALOG_WIDTH}" height="13" rx="3.5" fill="url(#wood)"/>` +
    `<rect x="2" y="47" width="${ANALOG_WIDTH - 4}" height="1" fill="#ffebc8" fill-opacity="0.45"/>` +
    `</svg>`
  )
}
