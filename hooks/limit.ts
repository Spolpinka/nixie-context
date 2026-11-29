import type { NixieLimit } from '../types'

/** Ширина совпадает с шириной скина, под которым стоит ряд */
export const LIMIT_HEIGHT = 54

const COUNT = 10
const COLOR = '#38e0cf'

/** Окно за 5 часов из того, что прислал Claude Code; без подписки его нет */
export const fiveHourOf = (
  limits: readonly { kind: string; percentUsed: number; resetsAt?: string }[],
): NixieLimit => {
  const found = limits.find(limit => limit.kind === 'five_hour')

  return found
    ? { percent: found.percentUsed, resetsAt: found.resetsAt }
    : { percent: null }
}

/** После времени сброса прежняя цифра уже неверна, а новую пришлёт следующий ответ */
export const isExpired = ({ resetsAt }: NixieLimit, now: number): boolean =>
  resetsAt !== undefined && Date.parse(resetsAt) <= now

export const limitCaption = (percent: number | null): string =>
  percent === null
    ? 'лимит обновился'
    : `лимит за 5 часов: ${Math.round(percent)}%`

const lamp = (x: number, width: number, heat: number): string => {
  const mid = x + width / 2
  const radius = width / 2
  const shape = `M${x} 28 V${4 + radius} A${radius} ${radius} 0 0 1 ${x + width} ${4 + radius} V28 Z`
  const light =
    heat > 0
      ? `<g opacity="${(0.25 + 0.75 * heat).toFixed(2)}">` +
        `<ellipse cx="${mid}" cy="18.4" rx="${width * 0.62}" ry="11" fill="${COLOR}" fill-opacity="0.4"/>` +
        `<path d="M${mid - 3} 28 V14.8 L${mid} 10.7 L${mid + 3} 14.8 V28" fill="none" stroke="${COLOR}" stroke-width="2" stroke-linecap="round"/>` +
        `</g>`
      : ''

  return (
    `<path d="${shape}" fill="#161012" stroke="#d6e4f5" stroke-opacity="0.4" stroke-width="0.8"/>` +
    light +
    `<rect x="${x + 2.5}" y="${4 + width * 0.45}" width="2" height="11" rx="1" fill="#ffffff" fill-opacity="0.3"/>`
  )
}

/** Второй ряд ламп, тоньше и холоднее: каждая отвечает за 10% лимита */
export const limitSvg = (percent: number | null, width: number): string => {
  // Под тремя большими лампами ряд уже, чем под десятью маленькими
  const isNarrow = width < 200
  const tubeWidth = isNarrow ? 12 : 16
  const gap = isNarrow ? 4 : 10
  const left = (width - COUNT * tubeWidth - (COUNT - 1) * gap) / 2
  const lamps = Array.from({ length: COUNT }, (_, index) =>
    lamp(
      left + index * (tubeWidth + gap),
      tubeWidth,
      Math.min(1, Math.max(0, (percent ?? 0) / 10 - index)),
    ),
  ).join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${LIMIT_HEIGHT}" viewBox="0 0 ${width} ${LIMIT_HEIGHT}">` +
    `<defs><linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7850"/><stop offset="0.18" stop-color="#63442a"/><stop offset="0.7" stop-color="#3a2513"/><stop offset="1" stop-color="#22150a"/></linearGradient></defs>` +
    lamps +
    `<rect x="0" y="28" width="${width}" height="11" rx="3" fill="url(#wood)"/>` +
    `<rect x="2" y="29" width="${width - 4}" height="1" fill="#ffebc8" fill-opacity="0.45"/>` +
    // Средний бирюзовый читается и на тёмной, и на светлой теме
    `<text x="${width - 2}" y="52" text-anchor="end" font-family="'Helvetica Neue',Arial,sans-serif" font-size="14" fill="#22a99b">${limitCaption(percent)}</text>` +
    `</svg>`
  )
}
