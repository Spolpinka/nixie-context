export type NixieReading = {
  /** null, пока движок не сообщил заполнение: новый чат, /clear, только что сжатый */
  percent: number | null
  isCompacting: boolean
}

export type NixieSkin = 'digital' | 'analog'

declare module 'claude-code' {
  interface PluginState {
    'nixie-context': { reading: NixieReading; skin: NixieSkin }
  }
}
