import type { NixieReading } from '../types'

/** Дольше этого не идёт ни одна разовая анимация: прогрев десяти ламп — самая длинная */
export const TRANSITION_SECONDS = 2.5

/**
 * Картинки тянутся во всю свободную ширину: viewBox у них нет, а каждая лампа
 * стоит на своей доле ширины. Лампы при этом не растягиваются, расходятся только промежутки.
 *
 * Картинке задаётся заведомо большая ширина (предел движка): приложение само ужмёт
 * её до свободного места (max-width: 100%). А у самого рисунка своей ширины нет,
 * иначе браузер растянул бы его как фотографию и сплющил лампы.
 */
export const STRETCH_WIDTH = 4096

/** Рисунок вокруг точки x = 0, поставленный на share процентов ширины */
export const place = (share: number, scale: number, content: string): string =>
  `<svg x="${share}%" y="0" overflow="visible"><g transform="scale(${scale})">${content}</g></svg>`

export const stretched = (height: number, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${height}">${content}</svg>`

/** Прогрев (from === null) или смена показаний, начавшиеся age секунд назад */
export type Transition = { from: number | null; age: number }

export type Motion = { isWorking?: boolean; transition?: Transition }

export const transitionOf = (
  { percent, isCompacting, change }: NixieReading,
  now: number,
): Transition | undefined => {
  if (!change || percent === null || isCompacting) return undefined
  const age = Math.max(0, (now - change.at) / 1000)
  return age < TRANSITION_SECONDS ? { from: change.from, age } : undefined
}

/**
 * Задержка шага, который начинается на start-й секунде перехода. Картинку могут
 * нарисовать заново посреди анимации: отрицательная задержка продолжает с того же места.
 */
export const at = (transition: Transition, start: number): string =>
  `style="animation-delay:${(start - transition.age).toFixed(2)}s"`

export const isOverheated = ({ percent, isCompacting }: NixieReading): boolean =>
  !isCompacting && percent !== null && percent >= 85

/** Струйка дыма, поднимающаяся из точки (x, y) на высоту примерно rise */
export const smoke = (x: number, y: number, rise: number, delay: number): string => {
  const step = rise / 3
  const path =
    `M${x} ${y} q-5 ${-step / 2} 0 ${-step} t0 ${-step} t0 ${-step / 2}`

  return (
    `<g class="smoke" style="animation-delay:-${delay.toFixed(2)}s">` +
    `<path d="${path}" fill="none" stroke="#e4ded8" stroke-width="3.2" stroke-linecap="round" filter="url(#soft)"/>` +
    `</g>`
  )
}

/** Редкий треск: короткая вспышка с разлетающимися лучами */
export const crackle = (x: number, y: number, delay: number): string =>
  `<g class="crackle" style="animation-delay:-${delay.toFixed(2)}s">` +
  `<path d="M${x - 6} ${y - 4}L${x - 2} ${y - 1}M${x + 2} ${y - 2}L${x + 7} ${y - 6}M${x + 1} ${y + 2}L${x + 5} ${y + 6}M${x - 2} ${y + 2}L${x - 5} ${y + 5}" stroke="#ffd36b" stroke-width="1.2" stroke-linecap="round"/>` +
  `<circle cx="${x}" cy="${y}" r="1.8" fill="#ffffff"/>` +
  `</g>`

export const EFFECTS_CSS =
  // Прогрев: сначала тлеет красная нить, потом лампа разгорается в полную силу
  `.ignite{animation:ignite 1.1s ease-in both}` +
  `@keyframes ignite{0%,30%{opacity:0}55%{opacity:.35}62%{opacity:.15}100%{opacity:1}}` +
  `.ember{opacity:0;animation:ember 1.1s ease-out both}` +
  `@keyframes ember{0%{opacity:0}30%{opacity:.9}60%{opacity:.7}100%{opacity:0}}` +
  // Пока Claude отвечает, нити дрожат
  `.busy{animation:busy 1.15s steps(1) infinite}` +
  `@keyframes busy{0%{opacity:1}12%{opacity:.62}17%{opacity:1}39%{opacity:.8}44%{opacity:1}63%{opacity:.55}68%{opacity:.95}81%{opacity:.72}86%{opacity:1}}` +
  `.smoke{opacity:0;animation:smoke 3.2s linear infinite}` +
  `@keyframes smoke{0%{opacity:0;transform:translateY(7px)}25%{opacity:.95}65%{opacity:.6}100%{opacity:0;transform:translateY(-9px)}}` +
  `.crackle{opacity:0;animation:crackle 3.7s steps(1) infinite}` +
  `@keyframes crackle{0%{opacity:1}3%{opacity:0}5%{opacity:.8}7%{opacity:0}}`
