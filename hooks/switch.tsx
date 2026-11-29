import type { ClientModule } from 'claude-code'

/**
 * Прозрачная нажимаемая область поверх картинки тумблера: сама картинка
 * нажатий не принимает.
 */
const HitArea: ClientModule = (_, surface) => {
  const { Box } = surface.elements
  surface.onPointer(event => {
    if (event.type === 'down') surface.post('toggle')
  })

  return <Box width="100%" height="100%" />
}

export default HitArea
