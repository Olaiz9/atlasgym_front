import { expect, test } from '@playwright/test'
import { crearSocioConRutina, entrarComoSocioNuevo } from './soporte'

test('los kilos aceptan coma y punto y persisten en el borrador', async ({ page, request }) => {
  const { dni, clave } = await crearSocioConRutina(request, 'Kilos')
  await entrarComoSocioNuevo(page, dni, clave)
  await page.goto('/rutinas')
  const kg = page.getByLabel('KG serie 1', { exact: true })
  await kg.fill('12,5')
  await expect(kg).toHaveValue('12,5')
  await page.getByLabel('Repeticiones serie 1', { exact: true }).fill('10')
  await expect(kg).toHaveValue('12.5')
  await page.reload()
  await expect(page.getByLabel('KG serie 1', { exact: true })).toHaveValue('12.5')
  await page.getByLabel('KG serie 1', { exact: true }).fill('15.25')
  await page.getByLabel('Repeticiones serie 1', { exact: true }).click()
  await page.reload()
  await expect(page.getByLabel('KG serie 1', { exact: true })).toHaveValue('15.25')
})
