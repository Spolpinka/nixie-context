import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { NixieReading, NixieSkin } from '../types'
import { ANALOG_HEIGHT, ANALOG_WIDTH, analogSvg } from './analog'
import { HEIGHT, WIDTH, lampsSvg, moodOf } from './lamps'

const EMPTY: NixieReading = { percent: null, isCompacting: false }

const reading = atom({ plugin: 'nixie-context', key: 'reading' } as const, EMPTY)
const skin = atom({ plugin: 'nixie-context', key: 'skin' } as const, 'digital')

/** Что угодно, кроме 'analog' (в том числе пустое хранилище), — это цифры */
const asSkin = (stored: unknown): NixieSkin => (stored === 'analog' ? 'analog' : 'digital')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const { context } = await $.session.usage()
    const saved = asSkin(await $.store.get('skin'))
    await update($, skin, () => saved)
    await update($, reading, () => ({
      percent: context.percent ?? null,
      isCompacting: false,
    }))

    return started
  })

  on('session.measure', async ($, e, next) => {
    // Скин мог переключить другой чат: подхватываем его вместе с новой цифрой
    const saved = asSkin(await $.store.get('skin'))
    await update($, skin, () => saved)

    if (e.changed.includes('context')) {
      await update($, reading, old => ({
        ...old,
        percent: e.context.percent ?? null,
      }))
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

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)

      return (
        <Box justifyContent="flex-end">
          <Text dimColor>
            {now.percent === null ? '--' : now.percent}% · {moodOf(now)}
          </Text>
        </Box>
      )
    }

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const isAnalog = (await read($, skin)) === 'analog'

    return (
      <Box justifyContent="flex-end" alignItems="flex-end">
        <Box marginRight={1}>
          <Text dimColor>{moodOf(now)}</Text>
        </Box>
        <Svg
          source={isAnalog ? analogSvg(now) : lampsSvg(now)}
          alt={label}
          width={isAnalog ? ANALOG_WIDTH : WIDTH}
          height={isAnalog ? ANALOG_HEIGHT : HEIGHT}
        />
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
