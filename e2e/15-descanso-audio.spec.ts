import { expect, test } from '@playwright/test'
import { crearSocioConRutina, entrarComoSocioNuevo } from './soporte'

test('el descanso desbloquea audio al tocar y avisa una sola vez al terminar', async ({ page, request }) => {
  const { dni, clave } = await crearSocioConRutina(request, 'Descanso')
  // Instrumentamos solamente el audio: la rutina y el temporizador son los reales.
  await page.addInitScript(() => {
    const contadores = { contextos: 0, reanudaciones: 0, tonos: 0 }
    Object.assign(window, { audioDescansoPrueba: contadores })
    class AudioSimulado {
      state = 'suspended'
      currentTime = 0
      destination = {}
      constructor() { contadores.contextos++ }
      resume() { contadores.reanudaciones++; this.state = 'running'; return Promise.resolve() }
      createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} } }
      createOscillator() {
        return { type: '', frequency: { setValueAtTime() {} }, connect() {}, start() { contadores.tonos++ }, stop() {} }
      }
    }
    Object.defineProperty(window, 'AudioContext', { value: AudioSimulado, configurable: true })
  })
  await entrarComoSocioNuevo(page, dni, clave)
  await page.goto('/rutinas')
  const iniciar = page.getByRole('button', { name: 'Iniciar descanso', exact: true })
  await expect(iniciar).toBeVisible()
  await page.clock.install()
  await iniciar.click()
  const contadores = () => page.evaluate(() => (window as unknown as { audioDescansoPrueba: { contextos: number; reanudaciones: number; tonos: number } }).audioDescansoPrueba)
  expect(await contadores()).toEqual({ contextos: 1, reanudaciones: 1, tonos: 1 })
  // runFor ejecuta cada tick (fastForward puede saltearlos).
  await page.clock.runFor(91_000)
  await expect.poll(async () => (await contadores()).tonos).toBe(4)
  await page.clock.runFor(5000)
  expect((await contadores()).tonos).toBe(4)
  await iniciar.click()
  expect(await contadores()).toEqual({ contextos: 1, reanudaciones: 2, tonos: 5 })
})
