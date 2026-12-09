import { useState } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { PanelEjercicio } from './_components/panel-ejercicio'
import type { Ejercicio, RegistroSerie } from '@/lib/types'
vi.mock('./_components/use-video-ejercicio', () => ({ useVideoEjercicio: () => undefined, metaEjercicio: () => '' }))
const ejercicio = { id: 'e1', nombre: 'Sentadilla', series: 1, repeticiones: '10', descansoSegundos: 60 } as Ejercicio
function preparar(kg = 0) {
  const cambios = vi.fn()
  function Prueba() {
    const [series, setSeries] = useState<RegistroSerie[]>([{ serieNumero: 1, kg, reps: 10, completada: false }])
    return <PanelEjercicio ejercicio={ejercicio} seriesData={series} sesionPrevia={undefined} videos={[]} onChange={s => { cambios(s); setSeries(s) }} onIniciarDescanso={() => {}} />
  }
  render(<Prueba />)
  return { input: screen.getByLabelText('KG serie 1'), cambios }
}
it.each(['12,5', '12.5', '0,25'])('permite escribir %s sin perder el separador y guarda un número', async texto => {
  const { input, cambios } = preparar()
  await userEvent.type(input, texto)
  expect(input).toHaveValue(texto)
  expect(cambios.mock.lastCall?.[0][0].kg).toBe(Number(texto.replace(',', '.')))
  await userEvent.tab()
  expect(input).toHaveValue(String(Number(texto.replace(',', '.'))))
})
it('conserva la coma final mientras escribe y permite borrar', async () => {
  const { input, cambios } = preparar(20)
  await userEvent.clear(input)
  await userEvent.type(input, '2,')
  expect(input).toHaveValue('2,')
  await userEvent.type(input, '5')
  expect(cambios.mock.lastCall?.[0][0].kg).toBe(2.5)
  await userEvent.clear(input)
  expect(cambios.mock.lastCall?.[0][0].kg).toBe(0)
})
it('no convierte formatos inválidos en kilos parciales', () => {
  const { input, cambios } = preparar(15)
  for (const value of ['-2', '1,2,3', '12kg', '1e3', '1.2,3']) fireEvent.change(input, { target: { value } })
  expect(cambios).not.toHaveBeenCalled()
  expect(input).toHaveValue('15')
})
