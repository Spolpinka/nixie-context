export const TOGGLE_WIDTH = 160

/** Высота таблички без названия и с названием над рычажком */
const PLATE = 32
const TITLE = 12
/** Под табличкой место для тени, а под верхней ещё и просвет до нижней */
const SHADOW = 4
const GAP = 5

/** Середина таблички: рычажки обоих тумблеров и название стоят на этой оси */
const PIVOT = TOGGLE_WIDTH / 2

export type ToggleLabels = {
  title: string
  left: string
  right: string
  isRight: boolean
}

export const toggleAlt = ({ title, left, right, isRight }: ToggleLabels): string =>
  `Переключатель ${title || 'скина'}: ${isRight ? right : left}`

export const toggleHeight = ({ title }: ToggleLabels): number =>
  PLATE + SHADOW + (title ? TITLE : GAP)

/** Гравировка по латуни: янтарь на ней не виден, выбранное — тёмное и жирное */
const text = (x: number, y: number, anchor: string, label: string, color: string, isBold: boolean): string =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Georgia,serif" font-size="10"` +
  `${isBold ? ' font-weight="bold"' : ''} fill="${color}">${label}</text>`

const screw = (x: number, y: number): string =>
  `<circle cx="${x}" cy="${y}" r="2.4" fill="url(#brass)" stroke="#4a2f10" stroke-width="0.5"/>` +
  `<path d="M${x - 1.5} ${y + 1}L${x + 1.5} ${y - 1}" stroke="#3a240c" stroke-width="0.8"/>`

/** Латунный тумблер на выдвинутой табличке: рычажок наклонён к выбранной подписи */
export const toggleSvg = (labels: ToggleLabels): string => {
  const { title, left, right, isRight } = labels
  const height = toggleHeight(labels)
  const plate = PLATE + (title ? TITLE : 0)
  // Рычажок и боковые подписи в табличке с названием опущены на высоту названия
  const base = (title ? TITLE : 0) + 22
  const tip = isRight ? 9 : -9
  const side = (x: number, anchor: string, label: string, isChosen: boolean) =>
    text(x, base, anchor, label, isChosen ? '#2a1604' : '#664716', isChosen)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TOGGLE_WIDTH}" height="${height}" viewBox="0 0 ${TOGGLE_WIDTH} ${height}">` +
    `<defs>` +
    `<linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d9a0"/><stop offset="0.5" stop-color="#b4843c"/><stop offset="1" stop-color="#6e4a1c"/></linearGradient>` +
    `<linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c988"/><stop offset="0.45" stop-color="#c29a55"/><stop offset="1" stop-color="#99722f"/></linearGradient>` +
    // Координаты в пикселях: у вертикального отрезка нет ширины, чтобы растянуть по ней градиент
    `<linearGradient id="chrome" gradientUnits="userSpaceOnUse" x1="-12" y1="-18" x2="12" y2="4"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#a9b0b8"/><stop offset="1" stop-color="#4d535b"/></linearGradient>` +
    `</defs>` +
    `<rect x="5" y="${SHADOW}" width="150" height="${plate}" rx="5" fill="#000000" fill-opacity="0.45"/>` +
    `<rect x="5" y="1" width="150" height="${plate}" rx="5" fill="url(#plate)"/>` +
    `<rect x="7.5" y="3.5" width="145" height="${plate - 5}" rx="3.5" fill="none" stroke="#6e4a1c" stroke-opacity="0.7"/>` +
    screw(13, 8) +
    screw(147, 8) +
    screw(13, plate - 6) +
    screw(147, plate - 6) +
    (title ? text(PIVOT, 13, 'middle', title, '#3d2708', true) : '') +
    side(PIVOT - 18, 'end', left, !isRight) +
    side(PIVOT + 18, 'start', right, isRight) +
    `<g transform="translate(${PIVOT} ${base})">` +
    `<ellipse rx="14" ry="7" fill="url(#brass)" stroke="#4a2f10" stroke-width="0.6"/>` +
    `<ellipse cy="-1" rx="7.5" ry="3.6" fill="#2b1c0c"/>` +
    `<path d="M0 -1L${tip} -13" stroke="url(#chrome)" stroke-width="4.5" stroke-linecap="round"/>` +
    `<circle cx="${tip}" cy="-14" r="5" fill="url(#chrome)"/>` +
    `<circle cx="${tip - 1.5}" cy="-15.5" r="1.4" fill="#ffffff"/>` +
    `</g>` +
    `</svg>`
  )
}
