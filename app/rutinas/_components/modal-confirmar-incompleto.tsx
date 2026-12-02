'use client'

import { AlertCircle } from 'lucide-react'

// ── Modal de Confirmación de Entreno Incompleto ──────────────────────────────
export function ModalConfirmarIncompleto({
  completados,
  totalEjercicios,
  seriesCompletadas,
  totalSeries,
  onConfirmar,
  onClose,
}: {
  completados: number
  totalEjercicios: number
  seriesCompletadas: number
  totalSeries: number
  onConfirmar: () => void
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md p-6 overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="size-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
            <AlertCircle className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-white">¿Guardar entrenamiento incompleto?</h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Completaste <strong className="text-amber-300 font-bold">{completados} de {totalEjercicios}</strong> ejercicios ({seriesCompletadas} de {totalSeries} series).
            </p>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Se guardará el registro de las series que ya realizaste para que la próxima vez figuren en tu columna de <strong className="text-slate-200">Previa</strong> y no pierdas tu avance de hoy.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-[color,background-color] duration-150"
          >
            Seguir entrenando
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirmar()
              onClose()
            }}
            className="h-10 px-5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/20 transition-[color,background-color,transform] duration-150 active:scale-95"
          >
            Guardar progreso parcial
          </button>
        </div>
      </div>
    </div>
  )
}
