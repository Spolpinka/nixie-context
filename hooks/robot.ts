import type { NixieRobot } from '../types'

/** Остров робота: латунная рамка с тёмным окошком, внутри сцена */
export const ROBOT_WIDTH = 144
export const ROBOT_HEIGHT = 95

/** Короче этого сцена не бывает, чтобы быстрые действия не мелькали */
export const MIN_RUN_MS = 3000
/** Столько виден итог: палец вверх или разведённые руками */
export const RESULT_MS = 2500

type Face = 'work' | 'happy' | 'sad' | 'sleep'

const FACES: Record<Face, string> = {
  work:
    `<circle class="glow" cx="-9" cy="-64" r="5" fill="#ffb45c"/><circle class="glow" cx="10" cy="-64" r="5" fill="#ffb45c"/>` +
    `<path d="M-8-50H9" stroke="#ff8a1f" stroke-width="2.5"/>`,
  happy:
    `<path d="M-15-62q6-9 12 0M4-62q6-9 12 0" fill="none" stroke="#ffd36b" stroke-width="3.5" stroke-linecap="round"/>` +
    `<path d="M-10-52q10 10 21 0" fill="none" stroke="#ffd36b" stroke-width="3" stroke-linecap="round"/>`,
  sad:
    `<path d="M-14-68l10 10M-4-68l-10 10M5-68l10 10M15-68l-10 10" stroke="#ff6a3d" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M-9-47q10-7 19 0" fill="none" stroke="#ff6a3d" stroke-width="2.5"/>`,
  sleep:
    `<path d="M-15-62q6 5 12 0M4-62q6 5 12 0" fill="none" stroke="#a8683a" stroke-width="2.5" stroke-linecap="round"/>` +
    `<circle class="glow" cx="0" cy="-49" r="2.5" fill="#a8683a"/>`,
}

/** Сам робот без рук; точка (0, 0) — середина подошвы */
const body = (face: Face): string =>
  `<rect x="-31" y="-36" width="62" height="36" rx="7" fill="#8a6a3c"/>` +
  `<rect x="-25" y="-30" width="50" height="3" fill="#c9a25f"/>` +
  `<circle cx="0" cy="-14" r="7" fill="#3a2513"/><circle class="glow" cx="0" cy="-14" r="3.5" fill="#ffb02e"/>` +
  `<path d="M-24-38V-72a24 24 0 0 1 48 0V-38Z" fill="#23140c" stroke="#9aa6b5" stroke-width="1.5"/>` +
  `<rect x="-18" y="-80" width="4" height="34" rx="2" fill="#ffffff" fill-opacity="0.35"/>` +
  FACES[face]

const arm = (path: string): string =>
  `<path d="${path}" fill="none" stroke="#c9a25f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`

const hand = (x: number, y: number, more = ''): string =>
  `<circle cx="${x}" cy="${y}" r="6.5" fill="#e0bb77" ${more}/>`

const at = (x: number, y: number, scale: number, content: string): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`

/** Рука, которая ходит вверх-вниз вместе с тем, что она держит */
const moving = (name: string, content: string, delay = 0): string =>
  `<g class="${name}" style="animation-delay:-${delay}s">${content}</g>`

const gear = (x: number, y: number): string =>
  moving(
    'spin',
    `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#b4813a" stroke-width="6" stroke-dasharray="8 5.4"/>` +
      `<circle cx="${x}" cy="${y}" r="4.5" fill="#b4813a"/><path d="M${x} ${y}h13" stroke="#b4813a" stroke-width="3"/>`,
  )

export type Scene = { title: string; draw: string }

/** Сцены идут строго по кругу, так что каждая показывается одинаково часто */
export const SCENES: readonly Scene[] = [
  {
    title: 'крутит шестерёнки',
    draw:
      at(72, 108, 0.95, body('work') + arm('M-29-24L-52-16') + moving('tap', hand(-56, -15)) + arm('M29-24L50-30')) +
      gear(140, 78) +
      `<g transform="translate(148 40) scale(0.6) translate(-148 -40)">${gear(148, 40)}</g>`,
  },
  {
    title: 'скачет на механической лошади',
    draw:
      `<path d="M12 104h156" stroke="#6e5a44" stroke-width="2" stroke-dasharray="10 8" class="road"/>` +
      moving(
        'rock',
        `<path d="M38 99q52 20 104 0" fill="none" stroke="#9a7850" stroke-width="6" stroke-linecap="round"/>` +
          `<path d="M62 105L72 78M80 108V78M110 108V78M126 104L116 78" stroke="#8a6a3c" stroke-width="5" stroke-linecap="round"/>` +
          `<rect x="62" y="64" width="64" height="22" rx="11" fill="#b4813a"/>` +
          `<path d="M116 70L134 42l14 5-14 32Z" fill="#b4813a"/>` +
          `<path d="M130 36l26 8-4 13-24-6Z" fill="#c9a25f"/><path d="M134 36l2-12 9 14Z" fill="#c9a25f"/>` +
          `<circle cx="144" cy="46" r="2.5" fill="#23140c"/>` +
          `<path d="M118 66L130 40" stroke="#3a2513" stroke-width="5" stroke-dasharray="3 3"/>` +
          `<path d="M62 70q-22 0-24 22" fill="none" stroke="#3a2513" stroke-width="6" stroke-linecap="round"/>` +
          `<circle cx="94" cy="75" r="5" fill="#3a2513"/>` +
          at(86, 66, 0.58, body('happy') + arm('M29-24L60-30') + hand(64, -31) + arm('M-29-24L-46-62') + hand(-47, -66)),
      ),
  },
  {
    title: 'рисует на доске',
    draw:
      `<rect x="86" y="18" width="84" height="64" rx="3" fill="#1f4436" stroke="#9a7850" stroke-width="5"/>` +
      `<path d="M92 84l-8 24M164 84l8 24" stroke="#9a7850" stroke-width="4"/>` +
      `<g fill="none" stroke="#eef4ea" stroke-width="2" stroke-linecap="round">` +
      `<path class="chalk" pathLength="100" d="M108 40a10 10 0 1 1 .1 0M108 22v-0M108 56v4M92 40h-0M124 40h5"/>` +
      `<path class="chalk" style="animation-delay:-2.6s" pathLength="100" d="M96 70l14-12 12 9 16-24 12 14 12-8"/>` +
      `<path class="chalk" style="animation-delay:-1.3s" pathLength="100" d="M136 30h26M136 37h18"/>` +
      `</g>` +
      at(42, 108, 0.82, body('work') + arm('M-29-24L-44-6') + moving('scribble', arm('M29-24L58-52') + hand(60, -54) + `<path d="M62-58l7-8" stroke="#eef4ea" stroke-width="4"/>`)),
  },
  {
    title: 'печатает на машинке',
    draw:
      at(62, 100, 0.85, body('work')) +
      moving('paper', `<rect x="108" y="30" width="40" height="46" fill="#f4efe2"/><path d="M114 40h28M114 47h22M114 54h26M114 61h16" stroke="#6e665a" stroke-width="2"/>`) +
      `<path d="M92 108l8-34h56l8 34Z" fill="#2c3a44"/><rect x="96" y="68" width="64" height="9" rx="4" fill="#b4813a"/>` +
      `<g fill="#e8d9b8">` +
      [0, 1, 2, 3, 4].map(i => `<circle cx="${106 + i * 11}" cy="90" r="3.6"/><circle cx="${111 + i * 11}" cy="100" r="3.6"/>`).join('') +
      `</g>` +
      moving('tap', arm('M38 80L90 82') + hand(96, 84)) +
      moving('tap', arm('M84 82L104 76') + hand(112, 82), 0.18),
  },
  {
    title: 'куёт на наковальне',
    draw:
      at(54, 108, 0.88, body('work') + arm('M-29-24L-48-12') + hand(-50, -11)) +
      `<path d="M108 76h54q-6 12-20 13v9h12v10h-42v-10h12v-9q-12-2-16-13Z" fill="#5d646e"/><rect x="108" y="74" width="54" height="4" fill="#aab2bd"/>` +
      `<rect x="118" y="68" width="26" height="7" rx="2" fill="#ff7a14" class="glow"/>` +
      `<g class="hammer">` +
      arm('M78 86L100 54') +
      `<path d="M100 54l22 6" stroke="#8a6a3c" stroke-width="5" stroke-linecap="round"/><rect x="116" y="48" width="16" height="26" rx="3" fill="#9aa1ac"/>` +
      `</g>` +
      `<g class="strike" stroke="#ffd36b" stroke-width="2.5" stroke-linecap="round"><path d="M118 68l-14-10M126 65l-2-18M136 68l14-12M142 73l18-4M114 73l-16-1"/></g>`,
  },
  {
    title: 'жонглирует лампочками',
    draw:
      [0, 0.5, 1]
        .map(delay =>
          moving(
            'juggle',
            `<circle r="11" fill="#ff7a14" fill-opacity="0.3"/><circle r="6.5" fill="#ffd08a"/><rect x="-3.5" y="5" width="7" height="6" rx="1.5" fill="#b4813a"/>`,
            delay,
          ),
        )
        .join('') +
      at(90, 108, 0.78, body('happy')) +
      moving('tap', arm('M68 90L44 76') + hand(40, 73)) +
      moving('tap', arm('M112 90L136 76') + hand(140, 73), 0.18),
  },
  {
    title: 'крутит педали и даёт свет',
    draw:
      `<g fill="none" stroke="#9aa1ac" stroke-width="3">` +
      moving('spin', `<circle cx="46" cy="88" r="19"/><path d="M46 69v38M27 88h38M33 75l26 26M59 75l-26 26"/>`) +
      `</g>` +
      `<path d="M46 88L72 66H112L96 90ZM112 66l-8-16h14M72 66l-6-8h16" fill="none" stroke="#b4813a" stroke-width="5" stroke-linejoin="round"/>` +
      moving('spin', `<circle cx="96" cy="90" r="12" fill="none" stroke="#c9a25f" stroke-width="4" stroke-dasharray="6 4"/><path d="M96 78v24" stroke="#e0bb77" stroke-width="4"/>`) +
      at(72, 66, 0.6, body('work') + arm('M29-24L58-28') + hand(62, -29)) +
      `<path d="M96 100H150V62" fill="none" stroke="#6e5a44" stroke-width="2.5"/>` +
      `<circle class="power" cx="150" cy="42" r="24" fill="#ffb02e" fill-opacity="0.35"/>` +
      `<path d="M142 56q-9-9-9-18a17 17 0 0 1 34 0q0 9-9 18Z" fill="#3a2a18" stroke="#d6e4f5" stroke-opacity="0.6"/>` +
      `<path class="power" d="M145 54V40l5-8 5 8v14" fill="none" stroke="#ffe0a0" stroke-width="2.5"/>` +
      `<rect x="142" y="56" width="16" height="9" rx="2" fill="#b4813a"/>`,
  },
]

export const sceneOf = (index: number): Scene => SCENES[index % SCENES.length]!

export const robotAlt = ({ phase, scene }: NixieRobot): string =>
  phase === 'run'
    ? `Робот ${sceneOf(scene).title}`
    : phase === 'ok'
      ? 'Робот: всё получилось'
      : phase === 'err'
        ? 'Робот: вышла ошибка'
        : 'Робот отдыхает'

const IDLE =
  at(88, 108, 0.95, body('sleep') + arm('M-29-24L-46-4M29-24L46-4')) +
  [0, 1, 2]
    .map(i => `<text class="snore" style="animation-delay:-${i}s" x="118" y="52" font-family="Georgia,serif" font-size="${13 + i * 2}" fill="#c9a25f">z</text>`)
    .join('')

const thumb = (pop: string): string =>
  at(
    76,
    108,
    0.95,
    body('happy') +
      arm('M-29-24L-50-14M29-24L54-40') +
      `<g ${pop}><rect x="50" y="-58" width="30" height="26" rx="8" fill="#e0bb77"/><rect x="54" y="-80" width="11" height="28" rx="5.5" fill="#e0bb77"/><path d="M67-50h12M67-44h12M67-38h12" stroke="#8a6a3c" stroke-width="1.5"/></g>`,
  )

const SHRUG = at(
  90,
  108,
  0.95,
  body('sad') +
    moving('shrug', arm('M-29-24L-54-40M29-24L54-40') + `<ellipse cx="-60" cy="-44" rx="13" ry="6" fill="#e0bb77"/><ellipse cx="60" cy="-44" rx="13" ry="6" fill="#e0bb77"/>`),
)

const CSS =
  `.tap{animation:tap .36s ease-in-out infinite}@keyframes tap{50%{transform:translateY(-7px)}}` +
  `.spin{animation:spin 1.4s linear infinite;transform-box:fill-box;transform-origin:center}@keyframes spin{to{transform:rotate(360deg)}}` +
  `.pop{animation:pop .55s cubic-bezier(.3,1.7,.5,1) both;transform-box:fill-box;transform-origin:50% 100%}@keyframes pop{from{transform:scale(.2)}to{transform:scale(1)}}` +
  `.shrug{animation:shrug 1s ease-in-out infinite}@keyframes shrug{50%{transform:translateY(-5px)}}` +
  `.glow{animation:glow 1.3s ease-in-out infinite}@keyframes glow{50%{opacity:.45}}` +
  `.rock{animation:rock 1s ease-in-out infinite;transform-origin:90px 110px}@keyframes rock{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}` +
  `.road{animation:road .6s linear infinite}@keyframes road{to{stroke-dashoffset:18}}` +
  `.chalk{stroke-dasharray:100;animation:chalk 4s linear infinite}@keyframes chalk{0%{stroke-dashoffset:100}55%,90%{stroke-dashoffset:0}100%{stroke-dashoffset:0;opacity:0}}` +
  `.scribble{animation:scribble .5s ease-in-out infinite}@keyframes scribble{0%,100%{transform:translate(0,0)}33%{transform:translate(4px,-6px)}66%{transform:translate(-2px,5px)}}` +
  `.paper{animation:paper 3s steps(6) infinite}@keyframes paper{from{transform:translateY(22px)}to{transform:translateY(-6px)}}` +
  `.hammer{animation:hammer .9s ease-in infinite;transform-origin:78px 86px}@keyframes hammer{0%,100%{transform:rotate(-48deg)}55%,68%{transform:rotate(8deg)}}` +
  `.strike{opacity:0;animation:strike .9s steps(1) infinite}@keyframes strike{0%,54%{opacity:0}55%,72%{opacity:1}73%{opacity:0}}` +
  `.juggle{animation:juggle 1.5s linear infinite;transform:translate(40px,62px)}@keyframes juggle{0%{transform:translate(40px,64px)}17%{transform:translate(56px,22px)}34%{transform:translate(90px,9px)}50%{transform:translate(124px,22px)}66%{transform:translate(140px,64px)}83%{transform:translate(90px,48px)}100%{transform:translate(40px,64px)}}` +
  `.power{animation:power .7s ease-in-out infinite}@keyframes power{0%,100%{opacity:.35}50%{opacity:1}}` +
  `.snore{opacity:0;animation:snore 3s ease-out infinite}@keyframes snore{0%{opacity:0;transform:translate(0,6px)}30%{opacity:1}100%{opacity:0;transform:translate(22px,-26px)}}`

const screw = (x: number, y: number): string =>
  `<circle cx="${x}" cy="${y}" r="2.4" fill="url(#brass)" stroke="#4a2f10" stroke-width="0.5"/>` +
  `<path d="M${x - 1.5} ${y + 1}L${x + 1.5} ${y - 1}" stroke="#3a240c" stroke-width="0.8"/>`

/**
 * age — сколько секунд идёт нынешняя фаза. Картинку рисуют заново и посреди фазы:
 * отрицательная задержка продолжает взмах с того же места.
 */
export const robotSvg = ({ phase, scene }: NixieRobot, age: number): string => {
  const picture =
    phase === 'run'
      ? sceneOf(scene).draw
      : phase === 'ok'
        ? thumb(`class="pop" style="animation-delay:${(-age).toFixed(2)}s"`)
        : phase === 'err'
          ? SHRUG
          : IDLE
  const plate = ROBOT_HEIGHT - 4

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ROBOT_WIDTH}" height="${ROBOT_HEIGHT}" viewBox="0 0 ${ROBOT_WIDTH} ${ROBOT_HEIGHT}">` +
    `<style>${CSS}</style>` +
    `<defs>` +
    `<linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d9a0"/><stop offset="0.5" stop-color="#b4843c"/><stop offset="1" stop-color="#6e4a1c"/></linearGradient>` +
    `<linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c988"/><stop offset="0.45" stop-color="#c29a55"/><stop offset="1" stop-color="#99722f"/></linearGradient>` +
    `<radialGradient id="room" cx="0.5" cy="0.75" r="0.8"><stop offset="0" stop-color="#3a2616"/><stop offset="1" stop-color="#17110d"/></radialGradient>` +
    `</defs>` +
    `<rect x="1" y="4" width="${ROBOT_WIDTH - 2}" height="${plate}" rx="6" fill="#000000" fill-opacity="0.45"/>` +
    `<rect x="1" y="1" width="${ROBOT_WIDTH - 2}" height="${plate}" rx="6" fill="url(#plate)"/>` +
    `<rect x="9" y="8" width="${ROBOT_WIDTH - 18}" height="${plate - 14}" rx="4" fill="url(#room)" stroke="#6e4a1c" stroke-width="1.5"/>` +
    screw(5, 5.5) +
    screw(ROBOT_WIDTH - 5, 5.5) +
    screw(5, plate - 3) +
    screw(ROBOT_WIDTH - 5, plate - 3) +
    // Сцена нарисована на холсте 180×116 и вписана в окошко
    `<svg x="10" y="9" width="${ROBOT_WIDTH - 20}" height="${plate - 16}" viewBox="0 0 180 114" preserveAspectRatio="xMidYMax meet">` +
    picture +
    `</svg>` +
    `</svg>`
  )
}
