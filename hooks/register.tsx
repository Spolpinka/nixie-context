import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { NixieLimit, NixieReading, NixieSkin } from '../types'
import { ANALOG_HEIGHT, ANALOG_WIDTH, analogSvg } from './analog'
import { transitionOf } from './effects'
import { HEIGHT, WIDTH, lampsSvg, moodOf } from './lamps'
import { LIMIT_HEIGHT, fiveHourOf, isExpired, limitCaption, limitSvg } from './limit'

/** Картинки нарисованы крупнее, а на экране показываются уменьшенными */
const SCALE = 0.7
const scaled = (size: number): number => Math.round(size * SCALE)

const EMPTY: NixieReading = { percent: null, isCompacting: false }

const reading = atom({ plugin: 'nixie-context', key: 'reading' } as const, EMPTY)
const NO_LIMIT: NixieLimit = { percent: null }
const limit = atom({ plugin: 'nixie-context', key: 'limit' } as const, NO_LIMIT)
const skin = atom({ plugin: 'nixie-context', key: 'skin' } as const, 'digital')

/** Что угодно, кроме 'analog' (в том числе пустое хранилище), — это цифры */
const asSkin = (stored: unknown): NixieSkin => (stored === 'analog' ? 'analog' : 'digital')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const { context, rateLimits } = await $.session.usage()
    await update($, limit, () => fiveHourOf(rateLimits))
    const saved = asSkin(await $.store.get('skin'))
    await update($, skin, () => saved)
    const now = await $.clock.now()
    await update($, reading, () => ({
      percent: context.percent ?? null,
      isCompacting: false,
      change: { from: null, at: now },
    }))

    return started
  })

  on('session.measure', async ($, e, next) => {
    // Скин мог переключить другой чат: подхватываем его вместе с новой цифрой
    const saved = asSkin(await $.store.get('skin'))
    await update($, skin, () => saved)

    if (e.changed.includes('rateLimits')) {
      await update($, limit, () => fiveHourOf(e.rateLimits))
    }

    if (e.changed.includes('context')) {
      const percent = e.context.percent ?? null
      const now = await $.clock.now()
      await update($, reading, old =>
        old.percent === percent
          ? old
          : { ...old, percent, change: { from: old.percent, at: now } },
      )
    }

    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    // Сжатие контекста субагента основную шкалу не трогает
    if (e.agentId !== undefined) {
      return next(e)
    }

    await update($, reading, old => ({ ...old, isCompacting: true }))
    let isDone = false
    try {
      const result = await next(e)
      isDone = result.skip === undefined

      return result
    } finally {
      // Старая цифра после сжатия неверна: новую пришлёт следующий ответ
      await update($, reading, old => ({
        ...(isDone ? {} : old),
        percent: isDone ? null : old.percent,
        isCompacting: false,
      }))
    }
  })

  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') {
      await update($, reading, () => EMPTY)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }

    const now = await read($, reading)
    const label =
      now.percent === null ? 'Контекст: пока нет данных' : `Контекст заполнен на ${now.percent}%`

    // Без подписки окна нет, и второй ряд не рисуется вовсе
    const quota = await read($, limit)
    const used =
      quota.percent === null
        ? undefined
        : {
            percent: isExpired(quota, await $.clock.now()) ? null : quota.percent,
          }

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)

      return (
        <Box justifyContent="flex-end">
          <Text dimColor>
            {now.percent === null ? '--' : now.percent}% · {moodOf(now)}
            {used ? ` · ${limitCaption(used.percent)}` : ''}
          </Text>
        </Box>
      )
    }

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const isAnalog = (await read($, skin)) === 'analog'

    const motion = {
      isWorking: e.props.isWorking,
      transition: now.change ? transitionOf(now, await $.clock.now()) : undefined,
    }

    return (
      <Box justifyContent="flex-end" alignItems="flex-end">
        <Box marginRight={1}>
          <Text dimColor>{moodOf(now)}</Text>
        </Box>
        <Box flexDirection="column" alignItems="flex-end">
          <Svg
            source={isAnalog ? analogSvg(now, motion) : lampsSvg(now, motion)}
            alt={label}
            width={scaled(isAnalog ? ANALOG_WIDTH : WIDTH)}
            height={scaled(isAnalog ? ANALOG_HEIGHT : HEIGHT)}
          />
          {used ? (
            <Svg
              source={limitSvg(used.percent, isAnalog ? ANALOG_WIDTH : WIDTH)}
              alt={limitCaption(used.percent)}
              width={scaled(isAnalog ? ANALOG_WIDTH : WIDTH)}
              height={scaled(LIMIT_HEIGHT)}
            />
          ) : null}
        </Box>
        <Box marginLeft={1} alignSelf="flex-start">
          <Button
            key="skin"
            label={isAnalog ? '⇄ Цифры' : '⇄ Аналог'}
            onPress={async () => {
              await update($, skin, old => (old === 'analog' ? 'digital' : 'analog'))
              await $.store.set('skin', await read($, skin))
            }}
          />
        </Box>
      </Box>
    )
  })
}
