'use client'

import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { API_BASE_URL, setStoredTotemSecret } from '@/lib/api-client'
import { guardarPadronCacheTotem, verificarClaveTerminal } from '@/lib/totem-offline'

interface ModalVincularTerminalProps {
  onVinculada: (padronCount: number) => Promise<void> | void
  onCerrar: () => void
}

export function ModalVincularTerminal({ onVinculada, onCerrar }: ModalVincularTerminalProps) {
  const [claveTerminalInput, setClaveTerminalInput] = useState('')
  const [mensajeVinculacion, setMensajeVinculacion] = useState<string | null>(null)
  const [errorVinculacion, setErrorVinculacion] = useState<string | null>(null)
  const [verificandoClave, setVerificandoClave] = useState(false)

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center gap-2 text-white font-black text-base mb-1">
          <KeyRound className="size-4 text-blue-400" />
          <span>Vincular tablet física del Tótem</span>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Solo para los titulares: ingresá la clave <code className="text-slate-200">ATLAS_TOTEM_SECRET</code>. Se verifica con el servidor antes de guardarla; una clave incorrecta nunca reemplaza a la que ya funciona.
        </p>
        <input
          type="password"
          value={claveTerminalInput}
          onChange={(e) => setClaveTerminalInput(e.target.value)}
          placeholder="Clave secreta de terminal..."
          className="w-full h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-blue-500 mb-3"
        />
        {mensajeVinculacion && (
          <p className="text-xs text-emerald-400 font-semibold mb-3">{mensajeVinculacion}</p>
        )}
        {errorVinculacion && (
          <p role="alert" className="text-xs text-rose-400 font-semibold mb-3">{errorVinculacion}</p>
        )}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCerrar}
            className="h-9 px-3 rounded-xl border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={verificandoClave || !claveTerminalInput.trim()}
            onClick={async () => {
              setMensajeVinculacion(null)
              setErrorVinculacion(null)
              setVerificandoClave(true)
              const res = await verificarClaveTerminal(claveTerminalInput, API_BASE_URL)
              setVerificandoClave(false)
              if (res.estado === 'INVALIDA') {
                setErrorVinculacion('Clave incorrecta. No se modificó la configuración del tótem.')
                return
              }
              if (res.estado === 'SIN_CONEXION') {
                setErrorVinculacion(
                  'Sin conexión con el servidor: no se puede verificar la clave. Probá de nuevo cuando vuelva Internet.'
                )
                return
              }
              setStoredTotemSecret(claveTerminalInput)
              if (typeof window !== 'undefined') {
                localStorage.setItem('atlas_totem_terminal_autorizada', 'true')
              }
              setClaveTerminalInput('')
              guardarPadronCacheTotem(res.padron)
              await onVinculada(res.padron.length)
              setMensajeVinculacion('Terminal vinculada y padrón offline sincronizado.')
              setTimeout(() => onCerrar(), 900)
            }}
            className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {verificandoClave ? 'Verificando…' : 'Verificar y vincular'}
          </button>
        </div>
      </div>
    </div>
  )
}
