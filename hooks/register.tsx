import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { NixieLimit, NixieReading, NixieRobot, NixieSkin } from '../types'
import { ANALOG_HEIGHT, ANALOG_WIDTH, analogSvg } from './analog'
import { transitionOf } from './effects'
import { HEIGHT, WIDTH, lampsSvg, moodOf } from './lamps'
import { LIMIT_HEIGHT, fiveHourOf, isExpired, limitCaption, limitSvg } from './limit'
import {
  RESULT_MS,
  ROBOT_HEIGHT,
  ROBOT_WIDTH,
  SHOW_AFTER_MS,
  robotAlt,
  robotSvg,
} from './robot'
import { TOGGLE_WIDTH, toggleAlt, toggleHeight, toggleSvg } from './toggle'
import type { ToggleLabels } from './toggle'

/** Картинки нарисованы крупнее, а на экране показываются уменьшенными */
const SCALE = 0.7
const scaled = (size: number): number => Math.round(size * SCALE)

const EMPTY: NixieReading = { percent: null, isCompacting: false }

const reading = atom({ plugin: 'nixie-context', key: 'reading' } as const, EMPTY)
const NO_LIMIT: NixieLimit = { percent: null }
const limit = atom({ plugin: 'nixie-context', key: 'limit' } as const, NO_LIMIT)
const skin = atom({ plugin: 'nixie-context', key: 'skin' } as const, 'digital')
const NO_ROBOT: NixieRobot = { phase: 'hidden', since: 0 }
const robot = atom({ plugin: 'nixie-context', key: 'robot' } as const, NO_ROBOT)
const isAnimated = atom({ plugin: 'nixie-context', key: 'isAnimated' } as const, true)

/** Останавливает всё движение в картинке: то, что видно только в движении, пропадает */
const still = (svg: string): string =>
  svg.replace('</style>', '*{animation:none!important}</style>')

/** Без анимации перебирать цифры при сжатии нечем: показываем «нет данных» */
const frozen = (now: NixieReading): NixieReading => (now.isCompacting ? EMPTY : now)

/** Что угодно, кроме 'analog' (в том числе пустое хранилище), — это цифры */
const asSkin = (stored: unknown): NixieSkin => (stored === 'analog' ? 'analog' : 'digital')

export const register: Register = on => {
  // Идущие сейчас команды, номер «смены» робота и была ли в ней ошибка
  const running = new Set<string>()
  let shift = 0
  let hasFailed = false

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const { context, rateLimits } = await $.session.usage()
    await update($, limit, () => fiveHourOf(rateLimits))
    const saved = asSkin(await $.store.get('skin'))
    await update($, skin, () => saved)
    const isWanted = (await $.store.get('animation')) !== 'off'
    await update($, isAnimated, () => isWanted)
    await update($, robot, () => NO_ROBOT)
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
    const isWanted = (await $.store.get('animation')) !== 'off'
    await update($, isAnimated, () => isWanted)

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

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    // Команды субагентов идут в фоне, робота они не вызывают
    if (e.agentId !== undefined || (await $.store.get('animation')) === 'off') {
      return next(e)
    }

    const id = e.tool_use_id
    if (running.size === 0) {
      shift += 1
      hasFailed = false
    }
    running.add(id)
    const mine = shift

    const appear = $.clock.after(SHOW_AFTER_MS, () => {
      void (async () => {
        if (!running.has(id) || !(await read($, isAnimated))) return
        if ((await read($, robot)).phase === 'run') return
        const since = await $.clock.now()
        await update($, robot, () => ({ phase: 'run' as const, since }))
      })()
    })

    let outcome: 'ok' | 'err' | 'none' = 'none'
    try {
      const result = await next(e)
      if (result.deny === undefined) {
        outcome = result.isError ? 'err' : 'ok'
      }

      return result
    } finally {
      appear.cancel()
      running.delete(id)
      hasFailed = hasFailed || outcome === 'err'

      // Пока идёт хоть одна команда, робот продолжает работать
      if (running.size === 0 && (await read($, robot)).phase === 'run') {
        const since = await $.clock.now()
        const phase =
          hasFailed ? ('err' as const) : outcome === 'ok' ? ('ok' as const) : ('hidden' as const)
        await update($, robot, () => ({ phase, since }))
        if (phase !== 'hidden') {
          $.clock.after(RESULT_MS, () => {
            // Новая команда могла начаться раньше: тогда робота не трогаем
            if (shift === mine) void update($, robot, () => NO_ROBOT)
          })
        }
      }
    }
  }).catch(($, e, next) => next(e))

  on('ui.message', async ($, e, next) => {
    if (e.element === 'skin') {
      await update($, skin, old => (old === 'analog' ? 'digital' : 'analog'))
      await $.store.set('skin', await read($, skin))
    }
    if (e.element === 'animation') {
      await update($, isAnimated, old => !old)
      await $.store.set('animation', (await read($, isAnimated)) ? 'on' : 'off')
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

    const { Box, Button, Svg } = $.ui.resolve(e)
    const isAnalog = (await read($, skin)) === 'analog'
    const isMoving = await read($, isAnimated)

    const motion = {
      isWorking: e.props.isWorking,
      transition: now.change ? transitionOf(now, await $.clock.now()) : undefined,
    }
    const draw = isAnalog ? analogSvg : lampsSvg
    const lamps = isMoving ? draw(now, motion) : still(draw(frozen(now)))

    const helper = await read($, robot)
    const age =
      helper.phase === 'hidden' ? 0 : Math.max(0, (await $.clock.now()) - helper.since) / 1000

    /** Свои переключатели умеет рисовать только приложение; остальным достаются кнопки */
    const switches = () => {
      if (e.surface === 'desktop') {
        const { Client } = $.ui.resolve(e)
        // Картинка тумблера, а поверх неё во всю ширину и высоту — область нажатия
        const tumbler = (key: string, labels: ToggleLabels) => (
          <Box position="relative">
            <Svg
              source={toggleSvg(labels)}
              alt={toggleAlt(labels)}
              width={TOGGLE_WIDTH}
              height={toggleHeight(labels)}
            />
            <Box position="absolute" top={0} left={0} right={0} bottom={0}>
              <Client key={key} module="./switch.tsx" width="100%" height="100%" />
            </Box>
          </Box>
        )

        return [
          tumbler('skin', { title: '', left: 'Digit', right: 'Analog', isRight: isAnalog }),
          tumbler('animation', { title: 'Animation', left: 'off', right: 'on', isRight: isMoving }),
        ]
      }

      return [
        <Button
          key="skin"
          plain
          label={isAnalog ? 'Digit' : 'Analog'}
          onPress={async () => {
            await update($, skin, old => (old === 'analog' ? 'digital' : 'analog'))
            await $.store.set('skin', await read($, skin))
          }}
        />,
        <Button
          key="animation"
          plain
          label={isMoving ? 'Animation off' : 'Animation on'}
          onPress={async () => {
            await update($, isAnimated, old => !old)
            await $.store.set('animation', (await read($, isAnimated)) ? 'on' : 'off')
          }}
        />,
      ]
    }

    return (
      <Box justifyContent="flex-end" alignItems="flex-end">
        {isMoving && helper.phase !== 'hidden' ? (
          <Box marginRight={2}>
            <Svg
              source={robotSvg(helper, age)}
              alt={robotAlt(helper)}
              width={scaled(ROBOT_WIDTH)}
              height={scaled(ROBOT_HEIGHT)}
            />
          </Box>
        ) : null}
        <Box flexDirection="column" alignItems="flex-end">
          <Svg
            source={lamps}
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
        <Box marginLeft={1} alignSelf="flex-start" flexDirection="column" alignItems="flex-end">
          {switches()}
        </Box>
      </Box>
    )
  })
}
