'use client'

import { RefObject } from 'react'
import Image from 'next/image'
import { Delete, ShieldCheck } from 'lucide-react'

interface PantallaPinTerminalProps {
  inputPinRef: RefObject<HTMLInputElement | null>
  pinInput: string
  pinInputRef: RefObject<string>
  errorPin: boolean
  mensajeErrorPin: string
  onDigito: (digito: string) => void
  onBorrar: () => void
  onLimpiar: () => void
  onChangePin: (valor: string) => void
  onVolverAlInicio: () => void
}

export function PantallaPinTerminal({
  inputPinRef,
  pinInput,
  pinInputRef,
  errorPin,
  mensajeErrorPin,
  onDigito,
  onBorrar,
  onLimpiar,
  onChangePin,
  onVolverAlInicio,
}: PantallaPinTerminalProps) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-8 select-none">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 size-[650px] rounded-full bg-blue-600/15 blur-[140px] z-0" />
      <div className="relative z-10 w-full max-w-[420px] rounded-3xl border border-slate-800 bg-slate-900/95 p-7 text-slate-100 shadow-2xl backdrop-blur-md">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/logo-atlas-blanco.png"
            alt="ATLAS GYM"
            width={160}
            height={70}
            className="h-10 w-auto object-contain mb-4 drop-shadow"
            priority
          />
          <div className="size-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3 shadow-inner">
            <ShieldCheck className="size-6" />
          </div>
          <h1 className="text-4xl font-black text-white">Terminal de Recepción</h1>
          <span className="mt-1 text-xs font-bold bg-slate-800 text-slate-300 px-3 py-0.5 rounded-full border border-slate-700">
            Modo Kiosco Protegido
          </span>
          <p className="mt-3 text-xs text-slate-400 leading-relaxed">
            Esta pantalla es exclusiva para las estaciones fijas de recepción. Para autorizar este dispositivo, ingresá el PIN de terminal.
          </p>
        </div>

        {/* Input oculto accesible para teclado físico y lectores */}
        <input
          ref={inputPinRef}
          type="password"
          inputMode="none"
          pattern="[0-9]*"
          maxLength={4}
          value={pinInput}
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '').slice(0, 4)
            if (val.length > pinInputRef.current.length) {
              const nuevoChar = val[val.length - 1]
              onDigito(nuevoChar)
            } else if (val.length < pinInputRef.current.length) {
              onChangePin(val)
            }
          }}
          className="sr-only"
          aria-label="PIN de terminal"
        />

        {/* Casilleros visibles de 4 dígitos */}
        <div className="mt-6 flex justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => {
            const tieneValor = pinInput.length > idx
            return (
              <div
                key={idx}
                className={`flex size-14 items-center justify-center rounded-2xl border-2 text-2xl font-black transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] duration-200 select-none ${
                  errorPin
                    ? 'border-rose-500 bg-rose-500/15 text-rose-400 scale-95'
                    : tieneValor
                    ? 'border-blue-500 bg-blue-500/20 text-blue-400 shadow-lg shadow-blue-500/25 scale-105'
                    : 'border-slate-800 bg-slate-950/70 text-slate-500'
                }`}
              >
                {tieneValor ? '●' : ''}
              </div>
            )
          })}
        </div>

        {errorPin ? (
          <p className="mt-3 text-center text-xs font-bold text-rose-400 animate-in fade-in duration-150">
            {mensajeErrorPin || 'PIN de terminal incorrecto'}
          </p>
        ) : (
          <p className="mt-3 text-center text-xs text-slate-500">
            Ingresá el código de autorización de 4 dígitos
          </p>
        )}

        {/* Teclado numérico en pantalla */}
        <div className="mt-6 grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onDigito(n)}
              className="h-14 rounded-2xl border border-slate-800 bg-slate-800/80 text-2xl font-bold text-white shadow-sm hover:bg-slate-700 active:scale-95 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer select-none"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={onLimpiar}
            className="h-14 rounded-2xl border border-slate-800/80 bg-slate-950/80 text-xs font-black text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer select-none"
          >
            Borrar
          </button>
          <button
            type="button"
            onClick={() => onDigito('0')}
            className="h-14 rounded-2xl border border-slate-800 bg-slate-800/80 text-2xl font-bold text-white shadow-sm hover:bg-slate-700 active:scale-95 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer select-none"
          >
            0
          </button>
          <button
            type="button"
            onClick={onBorrar}
            className="h-14 rounded-2xl border border-slate-800/80 bg-slate-950/80 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] cursor-pointer select-none"
            aria-label="Retroceso"
          >
            <Delete className="size-5" />
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
          <button
            type="button"
            onClick={onVolverAlInicio}
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer py-2 px-4 rounded-xl hover:bg-slate-800/60"
          >
            ← Volver al inicio de ATLAS
          </button>
        </div>
      </div>
    </main>
  )
}
