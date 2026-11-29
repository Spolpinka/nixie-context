import type { NixieLimit } from '../types'
import { place, stretched } from './effects'

const SCALE = 0.75
export const LIMIT_HEIGHT = Math.round(54 * SCALE)

const COUNT = 10
const TUBE = 16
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
export const limitSvg = (percent: number | null): string => {
  const lamps = Array.from({ length: COUNT }, (_, index) =>
    place(
      (index + 0.5) * (100 / COUNT),
      SCALE,
      lamp(-TUBE / 2, TUBE, Math.min(1, Math.max(0, (percent ?? 0) / 10 - index))),
    ),
  ).join('')

  return stretched(
    LIMIT_HEIGHT,
    `<defs><linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a7850"/><stop offset="0.18" stop-color="#63442a"/><stop offset="0.7" stop-color="#3a2513"/><stop offset="1" stop-color="#22150a"/></linearGradient></defs>` +
    lamps +
    `<rect x="0" y="${28 * SCALE}" width="100%" height="${11 * SCALE}" rx="2.5" fill="url(#wood)"/>` +
    `<rect x="0.5%" y="${29 * SCALE}" width="99%" height="1" fill="#ffebc8" fill-opacity="0.45"/>` +
    // Средний бирюзовый читается и на тёмной, и на светлой теме
    `<text x="100%" dx="-2" y="${51 * SCALE}" text-anchor="end" font-family="'Helvetica Neue',Arial,sans-serif" font-size="10" fill="#22a99b">${limitCaption(percent)}</text>`,
  )
}
