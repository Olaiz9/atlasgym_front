'use client'

import { RefObject } from 'react'
import { AlertTriangle, Check, XCircle } from 'lucide-react'
import { TemporizadorCierre } from './temporizador-cierre'
import { EstadoTotem, ResultadoFeedback } from './types'

interface ResultadoIngresoProps {
  estado: EstadoTotem
  dni: string
  resultado: ResultadoFeedback | null
  tiempoRestante: number
  inputDniRef: RefObject<HTMLInputElement | null>
  onDniChange: (val: string) => void
}

function formatearDniVisual(raw: string) {
  if (!raw) return ''
  if (raw.length <= 8) {
    return raw.replace(/(\d{1,2})(\d{3})?(\d{3})?/, (match, p1, p2, p3) => {
      let res = p1
      if (p2) res += '.' + p2
      if (p3) res += '.' + p3
      return res
    })
  }
  return raw
}

export function ResultadoIngreso({
  estado,
  dni,
  resultado,
  tiempoRestante,
  inputDniRef,
  onDniChange,
}: ResultadoIngresoProps) {
  return (
    <div className="md:flex-[1.15] min-w-0 flex flex-col justify-center gap-5 md:gap-7">
      {/* ESTADO 1: EN ESPERA / DIGITANDO DNI */}
      {estado === 'IDLE' && (
        <>
          <div>
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.9] text-[#FF7A8E]">
              Marcá tu
              <br />
              ingreso
            </h1>
            <p className="text-base md:text-xl text-slate-300 mt-3 md:mt-5">Escribí tu DNI, sin puntos.</p>
          </div>

          {/* VISOR DE DNI CON ENFOQUE ACTIVO */}
          <div className="w-full h-20 md:h-26 rounded-2xl md:rounded-[20px] border-2 border-blue-600 bg-slate-900 px-5 md:px-7 flex items-center">
            <input
              ref={inputDniRef}
              type="tel"
              inputMode="none"
              pattern="[0-9]*"
              maxLength={9}
              value={dni}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 9)
                onDniChange(val)
              }}
              className="sr-only"
              tabIndex={0}
              aria-label="Ingresar DNI"
            />
            {dni ? (
              <span className="font-display text-4xl md:text-6xl font-bold tracking-[0.08em] tabular-nums text-white">
                {formatearDniVisual(dni)}
              </span>
            ) : (
              <span className="font-display text-4xl md:text-6xl font-bold tracking-[0.08em] text-slate-500">— — —</span>
            )}
          </div>
        </>
      )}

      {/* ESTADO 2: ACCESO AUTORIZADO (AL DÍA) */}
      {estado === 'EXITO' && resultado?.alumno && (
        <div
          role="status"
          className="md:flex-1 rounded-3xl md:rounded-[28px] border-2 border-emerald-400 bg-[#0F3B2B] p-6 md:p-10 flex flex-col justify-center gap-4 md:gap-5 animate-in zoom-in-95 duration-200"
        >
          <span className="flex size-16 md:size-22 items-center justify-center rounded-full bg-emerald-400 text-emerald-950">
            <Check className="size-9 md:size-12" strokeWidth={3} />
          </span>
          <h2 className="font-display text-5xl md:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.9] text-white">
            ¡Buen entreno,
            <br />
            {resultado.alumno.nombre.split(' ')[0]}!
          </h2>
          <p className="text-base md:text-xl text-emerald-100">
            Cuota al día <span aria-hidden="true" className="text-slate-500">|</span> {resultado.alumno.plan}
          </p>
          <TemporizadorCierre tiempoRestante={tiempoRestante} color="bg-emerald-400" />
        </div>
      )}

      {/* ESTADO 3: ALERTA (CUOTA PENDIENTE O VENCIDA / MOROSO / YA REGISTRADO) */}
      {estado === 'ALERTA' && resultado?.alumno && (
        <div
          role="status"
          className="md:flex-1 rounded-3xl md:rounded-[28px] border-2 border-rose-300 bg-[#3A1714] p-6 md:p-10 flex flex-col justify-center gap-4 md:gap-5 animate-in zoom-in-95 duration-200"
        >
          <span className="flex size-16 md:size-22 items-center justify-center rounded-full bg-amber-300 text-amber-950">
            {resultado.esDuplicado ? <Check className="size-9 md:size-12" strokeWidth={3} /> : <AlertTriangle className="size-8 md:size-11" />}
          </span>
          <p className="text-sm md:text-base font-bold text-amber-300">
            {resultado.esDuplicado
              ? 'Ingreso ya registrado'
              : resultado.estadoCuenta === 'PENDIENTE'
              ? 'Cuota pendiente'
              : 'Cuota vencida'}
          </p>
          <h2 className="font-display text-5xl md:text-7xl lg:text-8xl font-extrabold uppercase leading-[0.9] text-white">
            Pasá, {resultado.alumno.nombre.split(' ')[0]}
          </h2>
          <p className="text-base md:text-xl text-rose-100">
            {resultado.motivo ||
              (resultado.estadoCuenta === 'PENDIENTE'
                ? 'Tu cuota del mes está pendiente. Acercate al mostrador cuando puedas.'
                : 'Tu cuota está vencida. Acercate al mostrador cuando puedas.')}
          </p>
          <p className="text-sm md:text-base text-slate-300">Plan: {resultado.alumno.plan}</p>
          <TemporizadorCierre tiempoRestante={tiempoRestante} color="bg-amber-300" />
        </div>
      )}

      {/* ESTADO 4: ERROR (DNI NO ENCONTRADO, INACTIVO O ERROR DE TERMINAL) */}
      {estado === 'ERROR' && (
        <div
          role="status"
          className="md:flex-1 rounded-3xl md:rounded-[28px] border-2 border-slate-600 bg-slate-900 p-6 md:p-10 flex flex-col justify-center gap-4 md:gap-5 animate-in zoom-in-95 duration-200"
        >
          <span className="flex size-16 md:size-22 items-center justify-center rounded-full bg-slate-700 text-white">
            <XCircle className="size-9 md:size-12" />
          </span>
          <p className="text-sm md:text-base font-bold text-slate-300">Acceso no registrado</p>
          <h2 className="font-display text-4xl md:text-6xl font-extrabold uppercase leading-[0.95] text-white">
            {resultado?.tituloError || 'No identificamos tu DNI'}
          </h2>
          <p className="text-base md:text-xl text-slate-300">
            {resultado?.motivo || 'El DNI ingresado no figura en el sistema de socios o el plan está inactivo.'}
          </p>
          <p className="text-sm md:text-base text-slate-400">Acercate a recepción para verificar tus datos de inscripción.</p>
          <TemporizadorCierre tiempoRestante={tiempoRestante} color="bg-slate-400" />
        </div>
      )}
    </div>
  )
}
