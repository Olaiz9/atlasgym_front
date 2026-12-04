'use client'

import { Tooltip } from '@/components/ui/tooltip'
import { EstadoTotem } from './types'

interface TecladoDniProps {
  estado: EstadoTotem
  dniLength: number
  procesando: boolean
  onAgregarDigito: (digito: string) => void
  onLimpiar: () => void
  onBorrarUltimo: () => void
  onEnviar: () => void
  onReiniciar: () => void
}

export function TecladoDni({
  estado,
  dniLength,
  procesando,
  onAgregarDigito,
  onLimpiar,
  onBorrarUltimo,
  onEnviar,
  onReiniciar,
}: TecladoDniProps) {
  return (
    <>
      {/* TECLADO NUMÉRICO TÁCTIL + BOTÓN PRINCIPAL */}
      <div className={`md:flex-1 min-w-0 flex flex-col gap-3 md:gap-4 ${estado === 'IDLE' ? '' : 'hidden md:flex'}`}>
        <div className="flex-1 grid grid-cols-3 grid-rows-4 gap-2.5 md:gap-3.5" role="group" aria-label="Teclado numérico">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onAgregarDigito(num)}
              disabled={estado !== 'IDLE'}
              className="min-h-14 rounded-2xl md:rounded-[20px] bg-slate-900 hover:bg-slate-800 active:bg-blue-600 font-display text-4xl md:text-5xl font-bold text-white transition-[background-color,transform] active:scale-95 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              {num}
            </button>
          ))}

          <Tooltip content="Limpiar DNI ingresado">
            <button
              type="button"
              onClick={onLimpiar}
              disabled={estado !== 'IDLE'}
              className="w-full h-full min-h-14 rounded-2xl md:rounded-[20px] border-2 border-slate-700 bg-transparent hover:bg-slate-900 text-lg md:text-2xl font-semibold text-slate-300 transition-[background-color,transform] active:scale-95 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              Limpiar
            </button>
          </Tooltip>

          <button
            type="button"
            onClick={() => onAgregarDigito('0')}
            disabled={estado !== 'IDLE'}
            className="min-h-14 rounded-2xl md:rounded-[20px] bg-slate-900 hover:bg-slate-800 active:bg-blue-600 font-display text-4xl md:text-5xl font-bold text-white transition-[background-color,transform] active:scale-95 disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            0
          </button>

          <Tooltip content="Borrar último dígito">
            <button
              type="button"
              onClick={onBorrarUltimo}
              disabled={estado !== 'IDLE'}
              aria-label="Borrar último número"
              className="w-full h-full min-h-14 rounded-2xl md:rounded-[20px] border-2 border-slate-700 bg-transparent hover:bg-slate-900 text-lg md:text-2xl font-semibold text-slate-300 transition-[background-color,transform] active:scale-95 disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              Borrar
            </button>
          </Tooltip>
        </div>

        {estado === 'IDLE' ? (
          <button
            type="button"
            disabled={dniLength < 6 || procesando}
            onClick={onEnviar}
            className="h-18 md:h-24 rounded-2xl md:rounded-[20px] bg-blue-600 hover:bg-blue-500 text-white font-display text-3xl md:text-4xl font-extrabold uppercase tracking-wide transition-[background-color,transform,opacity] active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {procesando ? 'Verificando…' : 'Marcar ingreso'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onReiniciar}
            className="h-18 md:h-24 rounded-2xl md:rounded-[20px] bg-blue-600 hover:bg-blue-500 text-white font-display text-3xl md:text-4xl font-extrabold uppercase tracking-wide transition-[background-color,transform] active:scale-98 cursor-pointer"
          >
            {estado === 'ERROR' ? 'Reintentar' : 'Siguiente socio'}
          </button>
        )}
      </div>

      {/* En celular el teclado se oculta con el resultado: el botón para seguir queda abajo del mensaje */}
      {estado !== 'IDLE' && (
        <button
          type="button"
          onClick={onReiniciar}
          className="md:hidden h-16 rounded-2xl bg-blue-600 text-white font-display text-2xl font-extrabold uppercase cursor-pointer"
        >
          {estado === 'ERROR' ? 'Reintentar' : 'Siguiente socio'}
        </button>
      )}
    </>
  )
}
