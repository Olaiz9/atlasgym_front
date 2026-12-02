'use client'

import { useState, useMemo } from 'react'
import { Rutina, Alumno } from '@/lib/types'
import { detectarConflictosAsignacionRutina } from '@/lib/rutina-utils'
import { Check, X, AlertCircle, Search } from 'lucide-react'

// ---------- Modal: Asignar Rutina a Alumno ----------
export function ModalAsignarRutina({
  rutina,
  rutinas,
  alumnos,
  onClose,
  onConfirm,
}: {
  rutina: Rutina
  rutinas: Rutina[]
  alumnos: Alumno[]
  onClose: () => void
  onConfirm: (alumnoIds: string[]) => void
}) {
  const [seleccionados, setSeleccionados] = useState<string[]>([])
  const [busquedaAlumno, setBusquedaAlumno] = useState('')
  const [mostrarConfirmacionReemplazo, setMostrarConfirmacionReemplazo] = useState(false)

  const conflictos = useMemo(() => {
    return detectarConflictosAsignacionRutina(seleccionados, rutinas, alumnos, rutina.id)
  }, [seleccionados, rutinas, alumnos, rutina.id])

  const alumnosFiltrados = alumnos.filter((a) => {
    if (!busquedaAlumno.trim()) return true
    const q = busquedaAlumno.trim().toLowerCase()
    return a.nombre.toLowerCase().includes(q) || (a.dni && a.dni.includes(q))
  })

  const toggleAlumno = (id: string) => {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (seleccionados.length === 0) return

    // Si algún alumno seleccionado ya tiene otra rutina asignada, pedimos confirmación explícita
    if (conflictos.length > 0 && !mostrarConfirmacionReemplazo) {
      setMostrarConfirmacionReemplazo(true)
      return
    }

    onConfirm(seleccionados)
    onClose()
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 rounded-3xl shadow-2xl text-slate-100 border border-slate-800 w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-black text-white">
              {mostrarConfirmacionReemplazo ? 'Aviso de reasignación' : 'Asignar rutina'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {mostrarConfirmacionReemplazo
                ? 'Algunos alumnos ya tienen otra rutina asignada'
                : 'Seleccioná uno o más alumnos'}
            </p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-white rounded-full p-1.5 hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {mostrarConfirmacionReemplazo ? (
          <div className="space-y-4 flex flex-col min-h-0 flex-1">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-400">
                <AlertCircle className="size-4 shrink-0 text-amber-400" />
                <span>Atención: Sobreescritura de rutina</span>
              </div>
              <p className="leading-relaxed text-slate-300">
                Los siguientes alumnos ya cuentan con un plan de entrenamiento activo y se les reemplazará por <strong>{rutina.nombre}</strong>:
              </p>
              <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {conflictos.map((c) => (
                  <div
                    key={c.alumnoId}
                    className="p-2 rounded-xl bg-slate-950/70 border border-amber-500/20 text-slate-200 flex items-center justify-between gap-2"
                  >
                    <span className="font-bold truncate">{c.alumnoNombre}</span>
                    <span className="text-xs text-amber-400/90 truncate shrink-0">
                      Actual: {c.rutinaAnteriorNombre}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              ¿Deseás confirmar el cambio y asignar esta nueva rutina a todos los alumnos seleccionados?
            </p>

            <div className="flex justify-end gap-3 pt-3 shrink-0">
              <button
                type="button"
                onClick={() => setMostrarConfirmacionReemplazo(false)}
                className="h-10 rounded-xl border border-slate-700 bg-slate-800/50 px-4 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                Volver a la lista
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirm(seleccionados)
                  onClose()
                }}
                className="h-10 rounded-xl bg-amber-600 px-5 text-xs font-bold text-white shadow-lg shadow-amber-600/25 hover:bg-amber-500 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] active:scale-95"
              >
                Sí, reemplazar y asignar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 flex flex-col min-h-0 flex-1">
            <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-300 shrink-0">
              <p className="font-bold text-slate-400">Rutina seleccionada:</p>
              <p className="text-sm font-extrabold text-blue-400 mt-0.5">{rutina.nombre}</p>
              <p className="text-xs text-blue-300/80 mt-1">{rutina.dias.length} días de entrenamiento</p>
            </div>

            <div className="relative shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busquedaAlumno}
                onChange={(e) => setBusquedaAlumno(e.target.value)}
                placeholder="Buscar alumno por nombre o DNI..."
                className="w-full pl-9 pr-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm"
              />
            </div>

            <div className="overflow-y-auto min-h-0 flex-1 space-y-1 border border-slate-800 rounded-xl p-2 max-h-[280px]">
              {alumnosFiltrados.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">No se encontraron alumnos</p>
              ) : (
                alumnosFiltrados.map((a) => {
                  const checked = seleccionados.includes(a.id)
                  const yaAsignada = a.rutinaId === rutina.id
                  const tieneOtraRutina = a.rutinaId && a.rutinaId !== rutina.id
                  const nombreOtraRutina = tieneOtraRutina
                    ? rutinas.find((r) => r.id === a.rutinaId)?.nombre || 'Otra rutina'
                    : null

                  return (
                    <label
                      key={a.id}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-600/20 border border-blue-500/40'
                          : 'hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAlumno(a.id)}
                        className="size-4 rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{a.nombre}</p>
                        <p className="text-xs text-slate-400 truncate">
                          {a.plan}
                          {yaAsignada && ' — Ya tiene esta rutina'}
                          {tieneOtraRutina && ` — Tiene: ${nombreOtraRutina}`}
                        </p>
                      </div>
                      {tieneOtraRutina && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                          Tiene rutina
                        </span>
                      )}
                      {checked && <Check className="size-4 text-blue-400 shrink-0" />}
                    </label>
                  )
                })
              )}
            </div>

            {seleccionados.length > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-400 shrink-0 px-1">
                <span>
                  {seleccionados.length} {seleccionados.length === 1 ? 'alumno seleccionado' : 'alumnos seleccionados'}
                </span>
                {conflictos.length > 0 && (
                  <span className="text-amber-400 font-medium">
                    ⚠️ {conflictos.length} con rutina previa
                  </span>
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-slate-700 bg-slate-800/50 px-5 text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-[color,background-color] duration-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={seleccionados.length === 0}
                className="h-10 rounded-xl bg-blue-600 px-5 text-xs font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-[color,background-color,transform] duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {conflictos.length > 0 ? 'Continuar asignación' : 'Confirmar asignación'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
