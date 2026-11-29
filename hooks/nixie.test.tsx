import { expect, mock, test } from 'claude-code/testing'

import { analogSvg, heatOf } from './analog'
import { transitionOf } from './effects'
import { charsOf, lampsSvg, moodOf } from './lamps'
import { fiveHourOf, isExpired, limitSvg } from './limit'
import { robotSvg } from './robot'
import { toggleSvg } from './toggle'

/** Все картинки полосы, кроме самих тумблеров */
const pictures = async <T extends { props: Record<string, unknown> }>(found: Promise<T[]>) =>
  (await found).filter(svg => !String(svg.props.alt).startsWith('Переключатель'))

const BAND = {
  plugin: 'nixie-context',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 19 },
    view: {},
  },
} as const

test('в лампах две цифры и знак процента, на ста — три цифры', () => {
  expect(charsOf(null).join('')).toBe('--%')
  expect(charsOf(7).join('')).toBe('07%')
  expect(charsOf(46).join('')).toBe('46%')
  expect(charsOf(100).join('')).toBe('100')
})

test('подпись меняется на 70 и 85 процентах', () => {
  expect(moodOf({ percent: 69, isCompacting: false })).toBe('контекст: норма')
  expect(moodOf({ percent: 70, isCompacting: false })).toBe('лампы греются')
  expect(moodOf({ percent: 85, isCompacting: false })).toBe('перегрев — /compact')
  expect(moodOf({ percent: 85, isCompacting: true })).toBe('перемотка…')
})

test('картинка помещается в лимит движка и при перемотке', () => {
  expect(lampsSvg({ percent: 100, isCompacting: true }).length).toBeLessThan(131072)
})

test('измерение контекста меняет лампы на всех поверхностях', async ($, on) => {
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('store.get', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 50_000 }))

  await $.session.measure({
    context: { window: 200000, percent: 46 },
    rateLimits: [],
    changed: ['context'],
  })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    // в приложении подписи о состоянии нет, всё видно по лампам; в терминале ламп нет
    const caption = await ui.find({ type: 'Text', text: /контекст: норма/ })
    expect(caption === undefined).toBe(surface !== 'terminal')
    await ui.unmount()
  }

  const desktop = await $.ui.mount({ ...BAND, surface: 'desktop' })
  // первое показание после пустого — это прогрев ламп
  expect((await desktop.find({ type: 'Svg' }))?.props.source).toContain('class="ignite"')
  await desktop.unmount()
})

test('каждая из десяти ламп отвечает за свои десять процентов', () => {
  const heat = Array.from({ length: 10 }, (_, i) => heatOf(46, i))
  expect(heat.slice(0, 4)).toEqual([1, 1, 1, 1])
  expect(Math.round(heat[4]! * 10)).toBe(6)
  expect(heat.slice(5)).toEqual([0, 0, 0, 0, 0])
  expect(heatOf(null, 0)).toBe(0)
  expect(analogSvg({ percent: 100, isCompacting: true }).length).toBeLessThan(131072)
})

test('переключатель меняет скин туда и обратно и запоминает выбор', async ($, on) => {
  let saved: unknown
  on('store.set', (_, e) => {
    saved = e.value
    return { value: undefined }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const width = async () => (await ui.find({ type: 'Svg' }))?.props.width

  expect(await width()).toBe(118)
  await ui.post('toggle', { in: 'skin' })
  expect(await width()).toBe(188)
  expect(saved).toBe('analog')
  await ui.post('toggle', { in: 'skin' })
  expect(await width()).toBe(118)
  expect(saved).toBe('digital')
  await ui.unmount()
})

const calm = { percent: 46, isCompacting: false }

test('пока Claude отвечает, нити дрожат, а во время перемотки — нет', () => {
  expect(lampsSvg(calm)).not.toContain('class="busy"')
  expect(lampsSvg(calm, { isWorking: true })).toContain('class="busy"')
  expect(analogSvg(calm)).not.toContain('class="busy"')
  expect(analogSvg(calm, { isWorking: true })).toContain('class="busy"')
  const rewinding = { percent: 46, isCompacting: true }
  expect(analogSvg(rewinding, { isWorking: true })).not.toContain('class="busy"')
})

test('прогрев и смена цифр идут один раз и не начинаются заново', () => {
  const changed = { ...calm, change: { from: 45, at: 10_000 } }
  expect(transitionOf(changed, 10_500)).toEqual({ from: 45, age: 0.5 })
  expect(transitionOf(changed, 13_000)).toBeUndefined()
  expect(transitionOf(calm, 10_500)).toBeUndefined()
  expect(lampsSvg(calm, { transition: { from: null, age: 0 } })).toContain('class="ignite"')
  expect(analogSvg(calm, { transition: { from: null, age: 0 } })).toContain('class="ignite"')
  // из 45 в 46 меняется только вторая лампа: одна старая цифра и четыре катода
  const swapped = lampsSvg(calm, { transition: { from: 45, age: 0 } })
  expect(swapped.split('class="leave"').length - 1).toBe(1)
  expect(swapped.split('class="cathode"').length - 1).toBe(4)
  // перерисовка посреди анимации продолжает с того же места
  expect(lampsSvg(calm, { transition: { from: 45, age: 0.5 } })).toContain('animation-delay:-0.50s')
})

test('дым появляется только от 85 процентов', () => {
  for (const draw of [lampsSvg, analogSvg]) {
    expect(draw({ percent: 84, isCompacting: false })).not.toContain('class="smoke"')
    expect(draw({ percent: 85, isCompacting: false })).toContain('class="smoke"')
  }
})

test('самая тяжёлая картинка помещается в лимит движка', () => {
  const full = { percent: 100, isCompacting: false }
  const motion = { isWorking: true, transition: { from: 87, age: 0 } }
  expect(lampsSvg(full, motion).length).toBeLessThan(131072)
  expect(analogSvg(full, motion).length).toBeLessThan(131072)
})

test('из лимитов берётся только окно за 5 часов', () => {
  const week = { kind: 'seven_day', percentUsed: 80 }
  expect(fiveHourOf([])).toEqual({ percent: null })
  expect(fiveHourOf([week])).toEqual({ percent: null })
  expect(fiveHourOf([week, { kind: 'five_hour', percentUsed: 23.5 }]).percent).toBe(23.5)
})

test('после времени сброса старая цифра лимита не показывается', () => {
  const window = { percent: 90, resetsAt: '2026-01-01T10:00:00Z' }
  const reset = Date.parse(window.resetsAt)
  expect(isExpired(window, reset - 1)).toBe(false)
  expect(isExpired(window, reset)).toBe(true)
  expect(limitSvg(null, 268)).toContain('лимит обновился')
})

test('в ряду лимита горят лампы по числу пройденных десятков', () => {
  for (const width of [168, 268]) {
    expect(limitSvg(35, width).split('<g opacity=').length - 1).toBe(4)
    expect(limitSvg(35, width)).toContain('лимит за 5 часов: 35%')
  }
})

test('второй ряд появляется вместе с данными о лимите и подходит под оба скина', async ($, on) => {
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 50_000 }))
  const context = { window: 200000, percent: 46 }

  const before = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await pictures(before.findAll({ type: 'Svg' }))).length).toBe(1)
  await before.unmount()

  await $.session.measure({
    context,
    rateLimits: [{ kind: 'five_hour', percentUsed: 35 }],
    changed: ['context', 'rateLimits'],
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const widths = async () => (await pictures(ui.findAll({ type: 'Svg' }))).map(svg => svg.props.width)
  expect(await widths()).toEqual([118, 118])
  await ui.post('toggle', { in: 'skin' })
  expect(await widths()).toEqual([188, 188])
  await ui.post('toggle', { in: 'skin' })
  await ui.unmount()

  const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await terminal.find({ type: 'Text', text: /лимит за 5 часов: 35%/ })).toBeDefined()
  await terminal.unmount()

  await $.session.measure({ context, rateLimits: [], changed: ['rateLimits'] })
  const after = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await pictures(after.findAll({ type: 'Svg' }))).length).toBe(1)
  await after.unmount()
})

const ROBOT_ALT = /^Робот/

test('робот выходит на долгой команде, показывает палец вверх и уходит', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000 })
  on('store.get', () => ({ value: undefined }))
  on('tool.call', async () => {
    await clock.sleep(10_000)
    return { result: 'готово' }
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const seen = async () =>
    (await pictures(ui.findAll({ type: 'Svg' })))
      .map(svg => String(svg.props.alt))
      .find(alt => ROBOT_ALT.test(alt))

  const call = $.tool.call({ tool: 'Bash', command: 'npm test' })
  await clock.advance(2_000)
  expect(await seen()).toBeUndefined()
  await clock.advance(1_500)
  expect(await seen()).toBe('Робот: команда выполняется')
  await clock.advance(7_000)
  await call
  expect(await seen()).toBe('Робот: команда выполнена')
  await clock.advance(2_600)
  expect(await seen()).toBeUndefined()
  await ui.unmount()
})

test('на ошибке робот разводит руками, а на короткой команде не появляется', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000 })
  on('store.get', () => ({ value: undefined }))
  let duration = 1_000
  on('tool.call', async () => {
    await clock.sleep(duration)
    return { isError: true, result: undefined, text: 'сломалось' }
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const robots = async () =>
    (await pictures(ui.findAll({ type: 'Svg' }))).filter(svg => ROBOT_ALT.test(String(svg.props.alt)))

  const short = $.tool.call({ tool: 'Bash', command: 'ls' })
  await clock.advance(5_000)
  await short
  expect((await robots()).length).toBe(0)

  duration = 6_000
  const long = $.tool.call({ tool: 'Bash', command: 'npm test' })
  await clock.advance(6_500)
  await long
  expect((await robots())[0]?.props.alt).toBe('Робот: команда завершилась с ошибкой')
  await ui.unmount()
})

test('выключенная анимация прячет робота и запоминается', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000 })
  const stored = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: stored.get(e.key) as string | undefined }))
  on('store.set', (_, e) => {
    stored.set(e.key, e.value)
    return { value: undefined }
  })
  on('tool.call', async () => {
    await clock.sleep(10_000)
    return { result: 'готово' }
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const count = async () => (await pictures(ui.findAll({ type: 'Svg' }))).length

  const call = $.tool.call({ tool: 'Bash', command: 'npm test' })
  await clock.advance(3_500)
  expect(await count()).toBe(2)
  // выключение прячет робота сразу, прямо во время команды
  await ui.post('toggle', { in: 'animation' })
  expect(await count()).toBe(1)
  expect(stored.get('animation')).toBe('off')
  await clock.advance(10_000)
  await call

  const again = $.tool.call({ tool: 'Bash', command: 'npm test' })
  await clock.advance(3_500)
  expect(await count()).toBe(1)
  await clock.advance(10_000)
  await again
  await ui.post('toggle', { in: 'animation' })
  expect(stored.get('animation')).toBe('on')
  await ui.unmount()
})

test('выезд робота не начинается заново при перерисовке', () => {
  const working = { phase: 'run' as const, since: 0 }
  expect(robotSvg(working, 0)).toContain('class="rise"')
  expect(robotSvg(working, 5)).not.toContain('class="rise"')
  expect(robotSvg({ phase: 'ok', since: 0 }, 1)).toContain('animation-delay:-1.00s')
})

test('переключатель показывает положение и переключается нажатием', async ($, on) => {
  const stored = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: stored.get(e.key) as string | undefined }))
  on('store.set', (_, e) => {
    stored.set(e.key, e.value)
    return { value: undefined }
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const chosen = async () =>
    (await ui.findAll({ type: 'Svg' }))
      .map(svg => String(svg.props.alt))
      .find(alt => alt.startsWith('Переключатель скина'))

  expect(await chosen()).toBe('Переключатель скина: Digit')
  await ui.pointer({ type: 'down', x: 2, y: 0, button: 'left', in: 'skin' })
  expect(stored.get('skin')).toBe('analog')
  expect(await chosen()).toBe('Переключатель скина: Analog')
  await ui.unmount()
})

test('без анимации картинка застывает, а при сжатии не пустеет', async ($, on) => {
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, isWorking: true } })
  const source = async () => String((await ui.find({ type: 'Svg' }))?.props.source)

  expect(await source()).not.toContain('animation:none!important')
  await ui.post('toggle', { in: 'animation' })
  expect(await source()).toContain('animation:none!important')
  await ui.post('toggle', { in: 'animation' })
  expect(await source()).not.toContain('animation:none!important')
  await ui.unmount()
})

test('там, где своих переключателей нет, остаются кнопки', async ($, on) => {
  on('store.set', () => ({ value: undefined }))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'skin' })
  expect((await ui.find({ type: 'Svg' }))?.props.width).toBe(188)
  await ui.press({ key: 'skin' })
  await ui.unmount()
})

test('рычажок тумблера наклонён к выбранной подписи', () => {
  const labels = { title: 'Animation', left: 'off', right: 'on' }
  expect(toggleSvg({ ...labels, isRight: false })).toContain('M0 -1L-9 -13')
  expect(toggleSvg({ ...labels, isRight: true })).toContain('M0 -1L9 -13')
})
