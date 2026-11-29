export type NixieReading = {
  /** null, пока движок не сообщил заполнение: новый чат, /clear, только что сжатый */
  percent: number | null
  isCompacting: boolean
  /** Когда показания менялись в последний раз; from === null — лампы прогреваются с нуля */
  change?: { from: number | null; at: number }
}

/** Лимит использования за 5 часов; null — данных нет, например без подписки */
export type NixieLimit = { percent: number | null; resetsAt?: string }

/** Что делает робот; since — когда началась нынешняя фаза */
export type NixieRobot = {
  phase: 'idle' | 'run' | 'ok' | 'err'
  since: number
  /** Номер сцены по порядку; растёт с каждым новым выходом */
  scene: number
}

export type NixieSkin = 'digital' | 'analog'

declare module 'claude-code' {
  interface PluginState {
    'nixie-context': {
      reading: NixieReading
      skin: NixieSkin
      limit: NixieLimit
      robot: NixieRobot
      isAnimated: boolean
      isClientBroken: boolean
    }
  }
}
