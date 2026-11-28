import { expect, test } from 'claude-code/testing'

import { analogSvg, heatOf } from './analog'
import { charsOf, lampsSvg, moodOf } from './lamps'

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
  expect(await desktop.find({ type: 'Svg' })).toBeDefined()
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

  expect(await width()).toBe(168)
  await ui.press({ key: 'skin' })
  expect(await width()).toBe(268)
  expect(saved).toBe('analog')
  await ui.press({ key: 'skin' })
  expect(await width()).toBe(168)
  expect(saved).toBe('digital')
  await ui.unmount()
})
