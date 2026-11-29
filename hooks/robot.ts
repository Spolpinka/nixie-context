import type { NixieRobot } from '../types'

/** Картинка нарисована крупнее, на экране уменьшается вместе с лампами */
export const ROBOT_WIDTH = 170
export const ROBOT_HEIGHT = 100

/** Команды короче этого робота не вызывают, чтобы он не мельтешил */
export const SHOW_AFTER_MS = 3000
/** Столько виден итог: палец вверх или разведённые руками */
export const RESULT_MS = 2500

export const robotAlt = ({ phase }: NixieRobot): string =>
  phase === 'ok'
    ? 'Робот: команда выполнена'
    : phase === 'err'
      ? 'Робот: команда завершилась с ошибкой'
      : 'Робот: команда выполняется'

const BODY =
  `<rect x="545" y="74" width="62" height="36" rx="7" fill="#8a6a3c"/>` +
  `<rect x="551" y="80" width="50" height="3" fill="#c9a25f"/>` +
  `<circle cx="576" cy="96" r="7" fill="#3a2513"/><circle class="glow" cx="576" cy="96" r="3.5" fill="#ffb02e"/>` +
  `<path d="M552 72V38a24 24 0 0 1 48 0V72Z" fill="#23140c" stroke="#9aa6b5" stroke-width="1.5"/>` +
  `<rect x="558" y="30" width="4" height="34" rx="2" fill="#ffffff" fill-opacity="0.35"/>`

const arm = (path: string): string =>
  `<path d="${path}" fill="none" stroke="#c9a25f" stroke-width="7" stroke-linecap="round"/>`

/** Одной рукой стучит, другой — крутится шестерёнка */
const WORKING =
  `<circle class="glow" cx="567" cy="46" r="5" fill="#ffb45c"/><circle class="glow" cx="586" cy="46" r="5" fill="#ffb45c"/>` +
  `<path d="M568 60h17" stroke="#ff8a1f" stroke-width="2.5"/>` +
  arm('M547 84L522 92') +
  `<circle class="tap" cx="518" cy="93" r="8" fill="#c9a25f"/>` +
  arm('M605 84L628 82') +
  `<g class="spin"><circle cx="642" cy="80" r="15" fill="none" stroke="#b4813a" stroke-width="5" stroke-dasharray="7 4.8"/><circle cx="642" cy="80" r="4" fill="#b4813a"/><path d="M642 80h12" stroke="#b4813a" stroke-width="3"/></g>`

const thumb = (pop: string): string =>
  `<path d="M561 48q6-9 12 0M580 48q6-9 12 0" fill="none" stroke="#ffd36b" stroke-width="3.5" stroke-linecap="round"/>` +
  `<path d="M566 58q10 10 21 0" fill="none" stroke="#ffd36b" stroke-width="3" stroke-linecap="round"/>` +
  arm('M547 86L526 96M605 86L630 70') +
  `<g ${pop}><rect x="626" y="52" width="30" height="26" rx="8" fill="#e0bb77"/><rect x="630" y="30" width="11" height="28" rx="5.5" fill="#e0bb77"/><path d="M643 60h12M643 66h12M643 72h12" stroke="#8a6a3c" stroke-width="1.5"/></g>`

const SHRUG =
  `<path d="M562 42l10 10M572 42l-10 10M581 42l10 10M591 42l-10 10" stroke="#ff6a3d" stroke-width="3" stroke-linecap="round"/>` +
  `<path d="M567 63q10-7 19 0" fill="none" stroke="#ff6a3d" stroke-width="2.5"/>` +
  `<g class="shrug">` +
  arm('M547 86L522 70M605 86L630 70') +
  `<ellipse cx="516" cy="66" rx="13" ry="6" fill="#e0bb77"/><ellipse cx="636" cy="66" rx="13" ry="6" fill="#e0bb77"/>` +
  `</g>`

/**
 * age — сколько секунд идёт нынешняя фаза. Картинку рисуют заново и посреди фазы:
 * отрицательные задержки продолжают выезд, взмах и уход с того же места.
 */
export const robotSvg = ({ phase }: NixieRobot, age: number): string => {
  const delay = (start: number) => `animation-delay:${(start - age).toFixed(2)}s`
  const isWorking = phase === 'run'
  const pose = isWorking
    ? WORKING
    : phase === 'ok'
      ? thumb(`class="pop" style="${delay(0)}"`)
      : SHRUG
  const figure = BODY + pose
  // Выезжает один раз в начале работы, прячется под конец показа итога
  const moving = isWorking
    ? age < 0.6
      ? `<g class="rise" style="${delay(0)}">${figure}</g>`
      : figure
    : `<g class="sink" style="${delay(RESULT_MS / 1000 - 0.45)}">${figure}</g>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ROBOT_WIDTH}" height="${ROBOT_HEIGHT}" viewBox="495 10 ${ROBOT_WIDTH} ${ROBOT_HEIGHT}">` +
    `<style>` +
    `.rise{animation:rise .55s cubic-bezier(.3,1.4,.5,1) both}` +
    `@keyframes rise{from{transform:translateY(105px)}to{transform:translateY(0)}}` +
    `.sink{animation:sink .45s ease-in both}` +
    `@keyframes sink{from{transform:translateY(0)}to{transform:translateY(105px)}}` +
    `.tap{animation:tap .36s ease-in-out infinite}` +
    `@keyframes tap{50%{transform:translateY(-7px)}}` +
    `.spin{animation:spin 1.4s linear infinite;transform-box:fill-box;transform-origin:center}` +
    `@keyframes spin{to{transform:rotate(360deg)}}` +
    `.pop{animation:pop .55s cubic-bezier(.3,1.7,.5,1) both;transform-box:fill-box;transform-origin:50% 100%}` +
    `@keyframes pop{from{transform:scale(.2)}to{transform:scale(1)}}` +
    `.shrug{animation:shrug 1s ease-in-out infinite}` +
    `@keyframes shrug{50%{transform:translateY(-5px)}}` +
    `.glow{animation:glow 1.3s ease-in-out infinite}` +
    `@keyframes glow{50%{opacity:.45}}` +
    `</style>` +
    moving +
    `</svg>`
  )
}
