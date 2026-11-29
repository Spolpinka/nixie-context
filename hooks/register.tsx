import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { NixieLimit, NixieReading, NixieRobot, NixieSkin } from '../types'
import { ANALOG_HEIGHT, analogSvg } from './analog'
import { STRETCH_WIDTH, transitionOf } from './effects'
import { HEIGHT, lampsSvg, moodOf } from './lamps'
import { LIMIT_HEIGHT, fiveHourOf, isExpired, limitCaption, limitSvg } from './limit'
import {
  MIN_RUN_MS,
  RESULT_MS,
  ROBOT_HEIGHT,
  ROBOT_WIDTH,
  robotAlt,
  robotSvg,
} from './robot'
import { TOGGLE_WIDTH, toggleAlt, toggleHeight, toggleSvg } from './toggle'
import type { ToggleLabels } from './toggle'

const EMPTY: NixieReading = { percent: null, isCompacting: false }

const reading = atom({ plugin: 'nixie-context', key: 'reading' } as const, EMPTY)
const NO_LIMIT: NixieLimit = { percent: null }
const limit = atom({ plugin: 'nixie-context', key: 'limit' } as const, NO_LIMIT)
const skin = atom({ plugin: 'nixie-context', key: 'skin' } as const, 'digital')
const NO_ROBOT: NixieRobot = { phase: 'idle', since: 0, scene: 0 }
/** Эти инструменты ждут ответа человека: работой робота это не назовёшь */
const WAITING_TOOLS = ['AskUserQuestion', 'ExitPlanMode']
/** Область нажатия поверх тумблеров сломалась: вместо них рисуем обычные кнопки */
const isClientBroken = atom({ plugin: 'nixie-context', key: 'isClientBroken' } as const, false)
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
  // Идущие сейчас действия и была ли среди них неудача
  const running = new Set<string>()
  let hasFailed = false
  let hasSucceeded = false

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const { context, rateLimits } = await $.session.usage()
    await update($, limit, () => fiveHourOf(rateLimits))
    const saved = asSkin(await $.store.get('skin'))
    await update($, skin, () => saved)
    const isWanted = (await $.store.get('animation')) !== 'off'
    await update($, isAnimated, () => isWanted)
    await update($, robot, () => NO_ROBOT)
    await update($, isClientBroken, () => false)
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

  on('tool.call', async ($, e, next) => {
    // Действия субагентов идут в фоне, робота они не занимают
    if (
      e.agentId !== undefined ||
      WAITING_TOOLS.includes(e.tool) ||
      (await $.store.get('animation')) === 'off'
    ) {
      return next(e)
    }

    const id = e.tool_use_id
    running.add(id)

    if ((await read($, robot)).phase !== 'run') {
      hasFailed = false
      hasSucceeded = false
      // Номер сцены общий для всех чатов, чтобы они шли по кругу поровну
      const last = await $.store.get('scene')
      const scene = typeof last === 'number' ? last + 1 : 0
      await $.store.set('scene', scene)
      const since = await $.clock.now()
      await update($, robot, () => ({ phase: 'run' as const, since, scene }))
    }

    try {
      const result = await next(e)
      if (result.deny === undefined) {
        if (result.isError) hasFailed = true
        else hasSucceeded = true
      }

      return result
    } finally {
      running.delete(id)

      /** Подводит итог, если за это время не началось ничего нового */
      const finish = async () => {
        const now = await read($, robot)
        if (running.size > 0 || now.phase !== 'run') return

        const since = await $.clock.now()
        const phase = hasFailed ? ('err' as const) : hasSucceeded ? ('ok' as const) : ('idle' as const)
        await update($, robot, old => ({ ...old, phase, since }))
        $.clock.after(RESULT_MS, () => {
          void update($, robot, old =>
            old.since === since ? { ...old, phase: 'idle' as const } : old,
          )
        })
      }

      if (running.size === 0) {
        const left = MIN_RUN_MS - ((await $.clock.now()) - (await read($, robot)).since)
        if (left > 0) {
          $.clock.after(left, () => void finish())
        } else {
          await finish()
        }
      }
    }
  }).catch(($, e, next) => next(e))

  on('ui.fault', async ($, e, next) => {
    await $.store.set('fault', `${e.phase}: ${e.reason}`.slice(0, 300))
    await update($, isClientBroken, () => true)

    return next(e)
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'skin') {
      await update($, skin, old => (old === 'analog' ? 'digital' : 'analog'))
      await $.store.set('skin', await read($, skin))
    }
    if (e.element === 'animation') {
      await update($, isAnimated, old => !old)
      await $.store.set('animation', (await read($, isAnimated)) ? 'on' : 'off')
    }

    // След последнего нажатия: по нему видно, доходят ли щелчки до мода.
    // Пишется после самого переключения, чтобы ничему не мешать.
    try {
      await $.store.set('lastPress', `${e.element} ${await $.clock.now()}`)
    } catch {
      // без следа переключатели работают так же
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
    const isBroken = await read($, isClientBroken)

    const motion = {
      isWorking: e.props.isWorking,
      transition: now.change ? transitionOf(now, await $.clock.now()) : undefined,
    }
    const draw = isAnalog ? analogSvg : lampsSvg
    const lamps = isMoving ? draw(now, motion) : still(draw(frozen(now)))

    const helper = await read($, robot)
    const age =
      helper.phase === 'idle' ? 0 : Math.max(0, (await $.clock.now()) - helper.since) / 1000

    /** Свои переключатели умеет рисовать только приложение; остальным достаются кнопки */
    const switches = () => {
      if (e.surface === 'desktop' && !isBroken) {
        const { Client } = $.ui.resolve(e)
        // Картинка тумблера, а поверх неё во всю ширину и высоту — область нажатия
        const tumbler = (key: string, labels: ToggleLabels) => (
          <Box key={`${key}-plate`} position="relative">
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

    // Все три блока всегда на своих местах: если соседей то добавлять, то убирать,
    // приложение может пересоздать область нажатия тумблера. Лампы занимают всё свободное.
    return (
      <Box key="band" width="100%" alignItems="flex-end">
        <Box key="island" flexShrink={0} marginRight={isMoving ? 1 : 0}>
          {isMoving ? (
            <Svg
              source={robotSvg(helper, age)}
              alt={robotAlt(helper)}
              width={ROBOT_WIDTH}
              height={ROBOT_HEIGHT}
            />
          ) : null}
        </Box>
        <Box
          key="lamps"
          flexDirection="column"
          alignItems="stretch"
          flexGrow={1}
          flexShrink={1}
          minWidth={0}
          overflow="hidden"
        >
          <Svg
            source={lamps}
            alt={label}
            width={STRETCH_WIDTH}
            height={isAnalog ? ANALOG_HEIGHT : HEIGHT}
          />
          {used ? (
            <Svg
              source={limitSvg(used.percent)}
              alt={limitCaption(used.percent)}
              width={STRETCH_WIDTH}
              height={LIMIT_HEIGHT}
            />
          ) : null}
        </Box>
        <Box key="toggles" flexShrink={0} marginLeft={1} alignSelf="flex-start" flexDirection="column" alignItems="flex-end">
          {switches()}
        </Box>
      </Box>
    )
  })
}
