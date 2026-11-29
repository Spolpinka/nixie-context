import { expect, test } from 'claude-code/testing'

import { analogSvg, heatOf } from './analog'
import { transitionOf } from './effects'
import { charsOf, lampsSvg, moodOf } from './lamps'
import { fiveHourOf, isExpired, limitSvg } from './limit'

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
    expect(await ui.find({ type: 'Text', text: /контекст: норма/ })).toBeDefined()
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

test('кнопка переключает скин туда и обратно и запоминает выбор', async ($, on) => {
  let saved: unknown
  on('store.set', (_, e) => {
    saved = e.value
    return { value: undefined }
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const width = async () => (await ui.find({ type: 'Svg' }))?.props.width

  expect(await width()).toBe(118)
  await ui.press({ key: 'skin' })
  expect(await width()).toBe(188)
  expect(saved).toBe('analog')
  await ui.press({ key: 'skin' })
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
  expect((await before.findAll({ type: 'Svg' })).length).toBe(1)
  await before.unmount()

  await $.session.measure({
    context,
    rateLimits: [{ kind: 'five_hour', percentUsed: 35 }],
    changed: ['context', 'rateLimits'],
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const widths = async () => (await ui.findAll({ type: 'Svg' })).map(svg => svg.props.width)
  expect(await widths()).toEqual([118, 118])
  await ui.press({ key: 'skin' })
  expect(await widths()).toEqual([188, 188])
  await ui.press({ key: 'skin' })
  await ui.unmount()

  const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await terminal.find({ type: 'Text', text: /лимит за 5 часов: 35%/ })).toBeDefined()
  await terminal.unmount()

  await $.session.measure({ context, rateLimits: [], changed: ['rateLimits'] })
  const after = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await after.findAll({ type: 'Svg' })).length).toBe(1)
  await after.unmount()
})
