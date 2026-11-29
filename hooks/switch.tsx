import type { ClientModule } from 'claude-code'

/** Строк хватает с запасом на самую высокую табличку: лишнее приложение обрезает */
const ROWS = [0, 1, 2, 3, 4]

/**
 * Прозрачная нажимаемая область поверх картинки тумблера: сама картинка
 * нажатий не принимает.
 *
 * Высоту область берёт по своему содержимому, а не по заданной height. Пустая
 * выходит в одну строку и до рычажка не достаёт, поэтому внутри пустые строки.
 */
const HitArea: ClientModule = (_, surface) => {
  const { Box, Text } = surface.elements
  surface.onPointer(event => {
    if (event.type === 'down') surface.post('toggle')
  })

  return (
    <Box flexDirection="column" width="100%">
      {ROWS.map(row => (
        <Text key={`row-${row}`}>{' '}</Text>
      ))}
    </Box>
  )
}

export default HitArea
