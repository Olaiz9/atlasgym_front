'use client'

import { useState, useCallback } from 'react'
import { Delete, Lock } from 'lucide-react'
import { PIN_TERMINAL_TOTEM_DEFAULT } from '@/lib/constants'

interface ModalBloquearTerminalProps {
  onBloquear: () => void
  onSalirAlLogin: () => void
  onCerrar: () => void
}

export function ModalBloquearTerminal({
  onBloquear,
  onSalirAlLogin,
  onCerrar,
}: ModalBloquearTerminalProps) {
  const [pinSalidaInput, setPinSalidaInput] = useState('')
  const [errorPinSalida, setErrorPinSalida] = useState(false)
  const [pinSalidaVerificado, setPinSalidaVerificado] = useState(false)

  const procesarPinSalida = useCallback((nuevo: string) => {
    setPinSalidaInput(nuevo)
    setErrorPinSalida(false)
    if (nuevo.length === 4) {
      const pinEsperado = process.env.NEXT_PUBLIC_TOTEM_PIN || PIN_TERMINAL_TOTEM_DEFAULT
      if (nuevo === pinEsperado) {
        setPinSalidaVerificado(true)
      } else {
        setErrorPinSalida(true)
        setTimeout(() => {
          setPinSalidaInput('')
          setErrorPinSalida(false)
        }, 700)
      }
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="size-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-3">
            <Lock className="size-6" />
          </div>
          <h3 className="text-lg font-black text-white">Bloquear Terminal</h3>
          <p className="mt-2 text-xs text-slate-400 leading-relaxed">
            {pinSalidaVerificado
              ? 'PIN verificado. Elegí si querés bloquear la pantalla o salir del modo tótem.'
              : 'Ingresá el PIN de 4 dígitos de la terminal para bloquear la pantalla o salir del modo tótem.'}
          </p>
        </div>

        {!pinSalidaVerificado ? (
          <div className="mt-5">
            <div className="flex justify-center gap-2.5">
              {[0, 1, 2, 3].map((idx) => {
                const tieneValor = pinSalidaInput.length > idx
                return (
                  <div
                    key={idx}
                    className={`flex size-12 items-center justify-center rounded-xl border-2 text-xl font-black select-none ${
                      errorPinSalida
                        ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                        : tieneValor
                        ? 'border-blue-500 bg-blue-500/20 text-blue-400'
                        : 'border-slate-800 bg-slate-950/70 text-slate-500'
                    }`}
                  >
                    {tieneValor ? '●' : ''}
                  </div>
                )
              })}
            </div>
            {errorPinSalida && (
              <p className="mt-2 text-center text-xs font-bold text-rose-400">
                PIN incorrecto.
              </p>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    if (pinSalidaInput.length >= 4) return
                    procesarPinSalida(pinSalidaInput + n)
                  }}
                  className="h-12 rounded-xl border border-slate-800 bg-slate-800/80 text-xl font-bold text-white hover:bg-slate-700 active:scale-95 cursor-pointer select-none"
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPinSalidaInput('')
                  setErrorPinSalida(false)
                }}
                className="h-12 rounded-xl border border-slate-800/80 bg-slate-950/80 text-xs font-black text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer select-none"
              >
                Borrar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pinSalidaInput.length >= 4) return
                  procesarPinSalida(pinSalidaInput + '0')
                }}
                className="h-12 rounded-xl border border-slate-800 bg-slate-800/80 text-xl font-bold text-white hover:bg-slate-700 active:scale-95 cursor-pointer select-none"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinSalidaInput((prev) => prev.slice(0, -1))
                  setErrorPinSalida(false)
                }}
                aria-label="Retroceso PIN salida"
                className="h-12 rounded-xl border border-slate-800/80 bg-slate-950/80 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer select-none"
              >
                <Delete className="size-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={onCerrar}
              className="mt-4 w-full h-10 rounded-xl bg-transparent hover:bg-slate-800 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
            >
              Cancelar y seguir en tótem
            </button>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onBloquear}
              className="w-full h-11 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-xs font-black text-white shadow-lg shadow-rose-600/20 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer"
            >
              Bloquear terminal ahora
            </button>
            <button
              type="button"
              onClick={onSalirAlLogin}
              className="w-full h-11 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 active:scale-95 text-xs font-bold text-slate-200 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer"
            >
              Salir del modo tótem e ir al login
            </button>
            <button
              type="button"
              onClick={onCerrar}
              className="w-full h-10 rounded-xl bg-transparent hover:bg-slate-800 text-xs font-semibold text-slate-400 hover:text-white transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer"
            >
              Cancelar y seguir en tótem
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
