import { expect, test } from '@playwright/test'
import { ApiAtlas, dniUnico, E2E, iniciarSesion, letrasUnicas } from './soporte'

test('los kilos aceptan coma y punto y persisten en el borrador', async ({ page, request }) => {
  const api = await ApiAtlas.comoTitular(request)
  const plan = await api.crearPlan(`Descanso ${letrasUnicas()}`, 20000)
  const rutina = await api.crearRutina(`Descanso ${letrasUnicas()}`)
  const dni = dniUnico()
  const alumno = await api.crearAlumno(`Alumno ${letrasUnicas()}`, dni, plan.id)
  await api.editarAlumno(alumno.id, { rutinaId: rutina.id })
  const login = await request.post(`${E2E.backend}/api/auth/login`, { data: { email: E2E.titular.email, password: E2E.titular.password } })
  expect(login.ok()).toBeTruthy()
  const { token } = await login.json()
  const clave = 'DescansoPrueba2026!'
  const credenciales = await request.post(`${E2E.backend}/api/alumnos/${alumno.id}/credenciales`, {
    headers: { Authorization: `Bearer ${token}` }, data: { usuario: dni, password: clave },
  })
  expect(credenciales.ok()).toBeTruthy()
  await iniciarSesion(page, dni, clave)
  await expect(page).not.toHaveURL(/\/login/)
  // Las credenciales asignadas por el titular pueden exigir el cambio inicial.
  {
    await expect(page.getByText('Actualizá tu contraseña inicial')).toBeVisible()
    await page.getByPlaceholder('Clave provisoria...').fill(clave)
    await page.getByPlaceholder('Nueva contraseña...', { exact: true }).fill('DescansoNueva2026!')
    await page.getByPlaceholder('Repetí la nueva contraseña...', { exact: true }).fill('DescansoNueva2026!')
    await page.getByRole('button', { name: 'Guardar nueva clave' }).click()
    await expect(page.getByText('Actualizá tu contraseña inicial')).toBeHidden()
  }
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
