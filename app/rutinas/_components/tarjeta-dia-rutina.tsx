'use client'

import { DiaRutina } from '@/lib/types'
import { Trash2, ChevronDown, ChevronUp, Clock, Search } from 'lucide-react'

// ---------- Subcomponente: Tarjeta de Día y Ejercicios ----------
export function TarjetaDiaRutina({
  dia,
  idx,
  puedeEliminar,
  onEliminarDia,
  onAbrirBuscador,
  onActualizarNombre,
  onAgregarEjercicio,
  onActualizarEjercicio,
  onEliminarEjercicio,
  onMoverEjercicio,
}: {
  dia: DiaRutina
  idx: number
  puedeEliminar: boolean
  onEliminarDia: () => void
  onAbrirBuscador: () => void
  onActualizarNombre: (nombre: string) => void
  onAgregarEjercicio: () => void
  onActualizarEjercicio: (ejId: string, campo: string, valor: any) => void
  onEliminarEjercicio: (ejId: string) => void
  onMoverEjercicio: (desde: number, hasta: number) => void
}) {
  return (
    <div className="rounded-2xl border border-slate-700/80 border-l-4 border-l-blue-500 bg-slate-950/40 shadow-md overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-800/70 border-b border-slate-700/80 px-4 py-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="shrink-0 text-[11px] font-black tracking-wide px-2 py-1 rounded-md bg-blue-600/20 border border-blue-500/40 text-blue-300">
            DÍA {idx + 1}
          </span>
          <input
            aria-label={`Nombre del día ${idx + 1}`}
            value={dia.nombre}
            onChange={(e) => onActualizarNombre(e.target.value)}
            placeholder={`Día ${idx + 1}`}
            className="font-bold text-sm bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700 outline-none text-white focus:ring-2 focus:ring-blue-500 flex-1 min-w-0"
          />
          {puedeEliminar && (
            <button
              type="button"
              onClick={onEliminarDia}
              aria-label={`Eliminar día ${idx + 1}`}
              title="Eliminar este día"
              className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 p-1.5 rounded-lg transition-colors shrink-0"
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onAbrirBuscador}
            className="text-xs font-bold text-blue-300 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
            title="Buscar en la videoteca de ejercicios"
          >
            <Search className="size-3.5 text-blue-400" />
            <span>Buscar en videoteca</span>
          </button>
          <button
            type="button"
            onClick={onAgregarEjercicio}
            className="text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
          >
            + Manual
          </button>
        </div>
      </div>

      <div className="p-4 space-y-2.5">
        {dia.ejercicios.map((ej, idxEj) => (
          <div key={ej.id} className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 text-xs space-y-2.5 shadow-sm">
            {/* Fila superior: orden, nombre del ejercicio y acciones */}
            <div className="flex items-center gap-2">
              <div className="flex flex-col shrink-0">
                <button
                  type="button"
                  onClick={() => onMoverEjercicio(idxEj, idxEj - 1)}
                  disabled={idxEj === 0}
                  aria-label={`Subir ${ej.nombre || 'ejercicio'}`}
                  title="Subir"
                  className="text-slate-400 hover:text-white hover:bg-slate-800 rounded p-0.5 disabled:opacity-25 disabled:hover:bg-transparent"
                >
                  <ChevronUp className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoverEjercicio(idxEj, idxEj + 1)}
                  disabled={idxEj === dia.ejercicios.length - 1}
                  aria-label={`Bajar ${ej.nombre || 'ejercicio'}`}
                  title="Bajar"
                  className="text-slate-400 hover:text-white hover:bg-slate-800 rounded p-0.5 disabled:opacity-25 disabled:hover:bg-transparent"
                >
                  <ChevronDown className="size-4" />
                </button>
              </div>
              <input
                aria-label="Nombre del ejercicio"
                value={ej.nombre}
                onChange={(e) => onActualizarEjercicio(ej.id, 'nombre', e.target.value)}
                placeholder="Nombre del ejercicio..."
                className="flex-1 min-w-0 font-semibold outline-none text-white placeholder:text-slate-500 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/80 focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={onAbrirBuscador}
                className="text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 p-1.5 rounded-lg transition-colors shrink-0"
                title="Buscar o sumar desde la videoteca"
                aria-label="Buscar en videoteca"
              >
                <Search className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => onEliminarEjercicio(ej.id)}
                aria-label="Eliminar ejercicio"
                className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 p-1.5 rounded-lg transition-colors shrink-0"
                title="Eliminar este ejercicio"
              >
                <Trash2 className="size-4" />
              </button>
            </div>

            {/* Fila inferior: Modalidad (Normal/Bi-serie/Drop set), Series, Reps, Descanso */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/60 text-slate-300">
              {/* Modalidad de serie */}
              <div className="flex items-center gap-1">
                <select
                  aria-label="Modalidad del ejercicio"
                  value={ej.tipoSerie || 'NORMAL'}
                  onChange={(e) => {
                    const nuevoTipo = e.target.value as 'NORMAL' | 'BI_SERIE' | 'DROP_SET'
                    onActualizarEjercicio(ej.id, 'tipoSerie', nuevoTipo)
                    if (nuevoTipo === 'BI_SERIE' && (!ej.repeticiones || ej.repeticiones === '10' || ej.repeticiones === '12')) {
                      onActualizarEjercicio(ej.id, 'repeticiones', '10 + 10')
                    } else if (nuevoTipo === 'DROP_SET' && (!ej.repeticiones || ej.repeticiones === '10' || ej.repeticiones === '12')) {
                      onActualizarEjercicio(ej.id, 'repeticiones', '8 + 8 + 8')
                    }
                  }}
                  className={`text-xs font-bold px-2 py-1 rounded-lg border outline-none cursor-pointer transition-colors ${
                    ej.tipoSerie === 'BI_SERIE'
                      ? 'bg-purple-950/60 text-purple-300 border-purple-800'
                      : ej.tipoSerie === 'DROP_SET'
                      ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <option value="NORMAL" className="bg-slate-900 text-white">Normal</option>
                  <option value="BI_SERIE" className="bg-slate-900 text-white">Bi-serie</option>
                  <option value="DROP_SET" className="bg-slate-900 text-white">Drop Set</option>
                </select>
              </div>

              {/* Series */}
              <div className="flex items-center gap-1 bg-slate-800/60 px-2 py-1 rounded-lg border border-slate-700/80">
                <span className="text-xs font-bold text-slate-400">Series:</span>
                <input
                  type="number"
                  min={1}
                  value={ej.series}
                  onChange={(e) => onActualizarEjercicio(ej.id, 'series', Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-9 text-center bg-slate-900 border border-slate-700 rounded py-0.5 font-mono font-bold text-white"
                  title="Series"
                  aria-label="Series"
                />
              </div>

              {/* Reps */}
              <div className="flex items-center gap-1 bg-slate-800/60 px-2 py-1 rounded-lg border border-slate-700/80 flex-1 min-w-[110px]">
                <span className="text-xs font-bold text-slate-400">Reps:</span>
                <input
                  value={ej.repeticiones}
                  onChange={(e) => onActualizarEjercicio(ej.id, 'repeticiones', e.target.value)}
                  placeholder={ej.tipoSerie === 'BI_SERIE' ? '10 + 10' : ej.tipoSerie === 'DROP_SET' ? '8 + 8 + 8' : '10-12'}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 font-mono font-bold text-white text-center"
                  title="Repeticiones"
                  aria-label="Repeticiones"
                />
              </div>

              {/* Descanso */}
              <div className="flex items-center gap-1 bg-slate-800/60 px-2 py-1 rounded-lg border border-slate-700/80 shrink-0" title="Tiempo de descanso entre series">
                <Clock className="size-3 text-blue-400" />
                <select
                  aria-label="Tiempo de descanso"
                  value={ej.descansoSegundos ?? 60}
                  onChange={(e) => onActualizarEjercicio(ej.id, 'descansoSegundos', parseInt(e.target.value, 10))}
                  className="text-xs font-mono font-bold text-slate-200 bg-transparent outline-none cursor-pointer"
                >
                  <option value={15} className="bg-slate-900 text-white">15s</option>
                  <option value={20} className="bg-slate-900 text-white">20s</option>
                  <option value={30} className="bg-slate-900 text-white">30s</option>
                  <option value={45} className="bg-slate-900 text-white">45s</option>
                  <option value={60} className="bg-slate-900 text-white">60s (1m)</option>
                  <option value={75} className="bg-slate-900 text-white">75s</option>
                  <option value={90} className="bg-slate-900 text-white">90s (1.5m)</option>
                  <option value={105} className="bg-slate-900 text-white">105s</option>
                  <option value={120} className="bg-slate-900 text-white">120s (2m)</option>
                  <option value={150} className="bg-slate-900 text-white">150s (2.5m)</option>
                  <option value={180} className="bg-slate-900 text-white">180s (3m)</option>
                  <option value={210} className="bg-slate-900 text-white">210s (3.5m)</option>
                  <option value={240} className="bg-slate-900 text-white">240s (4m)</option>
                  <option value={300} className="bg-slate-900 text-white">300s (5m)</option>
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
