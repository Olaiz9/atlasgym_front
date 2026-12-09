'use client'

import { useState } from 'react'
import { Rutina, DiaRutina, VideoTecnica } from '@/lib/types'
import { moverEnLista } from '@/lib/rutina-utils'
import { Plus, X, AlertCircle } from 'lucide-react'
import { TarjetaDiaRutina } from './tarjeta-dia-rutina'
import { ModalBuscarEjercicioVideoteca } from './modal-buscar-ejercicio-videoteca'

// ---------- Modal: Crear o Editar Rutina ----------
export function ModalNuevaRutina({
  rutinaAEditar,
  videosTecnica,
  onClose,
  onSave,
}: {
  rutinaAEditar?: Rutina | null
  videosTecnica: VideoTecnica[]
  onClose: () => void
  onSave: (rutina: Omit<Rutina, 'id'>) => void
}) {
  const esEdicion = !!rutinaAEditar
  const [nombre, setNombre] = useState(rutinaAEditar?.nombre || '')
  const [descripcion, setDescripcion] = useState(rutinaAEditar?.descripcion || '')
  const [objetivo, setObjetivo] = useState(rutinaAEditar?.objetivo || 'Hipertrofia')
  const [diaParaBuscar, setDiaParaBuscar] = useState<string | null>(null)
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null)
  const [dias, setDias] = useState<DiaRutina[]>(() => {
    if (rutinaAEditar && rutinaAEditar.dias.length > 0) {
      return rutinaAEditar.dias.map((d) => ({
        ...d,
        ejercicios: d.ejercicios.map((e) => ({ ...e })),
      }))
    }
    return [
      {
        id: 'd-1',
        nombre: 'Día 1 — Pecho y Tríceps',
        ejercicios: [
          { id: 'e-1', nombre: 'Press Banca Plano', series: 4, repeticiones: '10', tipoSerie: 'NORMAL', descansoSegundos: 90 },
          { id: 'e-2', nombre: 'Aperturas con Mancuernas', series: 3, repeticiones: '12', tipoSerie: 'NORMAL', descansoSegundos: 60 },
        ],
      },
    ]
  })


  const agregarDia = () => {
    setErrorValidacion(null)
    const num = dias.length + 1
    setDias((prev) => [
      ...prev,
      {
        id: `d-${Date.now()}`,
        nombre: `Día ${num} — Nuevo Día`,
        ejercicios: [
          { id: `e-${Date.now()}`, nombre: 'Ejercicio 1', series: 4, repeticiones: '10', tipoSerie: 'NORMAL', descansoSegundos: 60 },
        ],
      },
    ])
  }

  const eliminarDia = (diaId: string) => {
    setErrorValidacion(null)
    // La rutina conserva al menos un día.
    setDias((prev) => (prev.length > 1 ? prev.filter((d) => d.id !== diaId) : prev))
    setDiaParaBuscar((actual) => (actual === diaId ? null : actual))
  }

  const agregarEjercicioADia = (diaId: string) => {
    setErrorValidacion(null)
    setDias((prev) =>
      prev.map((d) =>
        d.id === diaId
          ? {
              ...d,
              ejercicios: [
                ...d.ejercicios,
                { id: `e-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`, nombre: 'Nuevo ejercicio', series: 3, repeticiones: '12', tipoSerie: 'NORMAL', descansoSegundos: 60 },
              ],
            }
          : d
      )
    )
  }

  const agregarEjercicioDesdeVideoteca = (diaId: string, videoTitulo: string) => {
    if (!videoTitulo) return
    const video = videosTecnica.find((v) => v.titulo.toLowerCase() === videoTitulo.toLowerCase())
    const nombreEj = video?.titulo || videoTitulo
    setDias((prev) =>
      prev.map((d) =>
        d.id === diaId
          ? {
              ...d,
              ejercicios: [
                ...d.ejercicios,
                {
                  id: `e-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                  nombre: nombreEj,
                  series: 3,
                  repeticiones: '10-12',
                  tipoSerie: 'NORMAL',
                  descansoSegundos: 60,
                },
              ],
            }
          : d
      )
    )
  }

  const actualizarNombreDia = (diaId: string, nuevoNombre: string) => {
    setErrorValidacion(null)
    setDias((prev) => prev.map((d) => (d.id === diaId ? { ...d, nombre: nuevoNombre } : d)))
  }

  const actualizarEjercicio = (diaId: string, ejId: string, campo: string, valor: any) => {
    setErrorValidacion(null)
    setDias((prev) =>
      prev.map((d) =>
        d.id === diaId
          ? {
              ...d,
              ejercicios: d.ejercicios.map((e) => (e.id === ejId ? { ...e, [campo]: valor } : e)),
            }
          : d
      )
    )
  }

  const moverEjercicio = (diaId: string, desde: number, hasta: number) => {
    setDias((prev) =>
      prev.map((d) => (d.id === diaId ? { ...d, ejercicios: moverEnLista(d.ejercicios, desde, hasta) } : d))
    )
  }

  const eliminarEjercicio = (diaId: string, ejId: string) => {
    setErrorValidacion(null)
    setDias((prev) =>
      prev.map((d) =>
        d.id === diaId
          ? { ...d, ejercicios: d.ejercicios.filter((e) => e.id !== ejId) }
          : d
      )
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) {
      setErrorValidacion('El nombre de la rutina es obligatorio.')
      return
    }
    if (dias.length === 0) {
      setErrorValidacion('Debe agregar al menos un día a la rutina.')
      return
    }
    for (let i = 0; i < dias.length; i++) {
      const dia = dias[i]
      if (!dia.nombre.trim()) {
        setErrorValidacion(`El día ${i + 1} no tiene un nombre válido.`)
        return
      }
      if (dia.ejercicios.length === 0) {
        setErrorValidacion(`El día "${dia.nombre}" debe incluir al menos un ejercicio.`)
        return
      }
      for (const ej of dia.ejercicios) {
        if (!ej.nombre.trim()) {
          setErrorValidacion(`Todos los ejercicios deben tener un nombre asignado (revisá "${dia.nombre}").`)
          return
        }
      }
    }
    setErrorValidacion(null)
    onSave({
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      objetivo,
      dias,
      esGenerica: true,
    })
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 rounded-3xl shadow-2xl text-slate-100 border border-slate-800 w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-3xl font-black text-white">
              {esEdicion ? 'Editar rutina' : 'Crear nueva rutina'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {esEdicion
                ? 'Los cambios se reflejarán automáticamente en todos los alumnos que la tengan asignada.'
                : 'Definí el nombre general, los días y sus ejercicios'}
            </p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-white rounded-full p-1.5 hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rutina-nombre" className="block text-xs font-bold text-slate-400 mb-1.5">Nombre de la rutina</label>
              <input
                id="rutina-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Hipertrofia 4 Días"
                required
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm"
              />
            </div>

            <div>
              <label htmlFor="rutina-objetivo" className="block text-xs font-bold text-slate-400 mb-1.5">Objetivo</label>
              <select
                id="rutina-objetivo"
                value={objetivo}
                onChange={(e) => setObjetivo(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white text-sm"
              >
                <option value="Hipertrofia" className="bg-slate-900 text-white">Hipertrofia</option>
                <option value="Fuerza" className="bg-slate-900 text-white">Fuerza y Potencia</option>
                <option value="Adaptación" className="bg-slate-900 text-white">Adaptación / Principiante</option>
                <option value="Funcional" className="bg-slate-900 text-white">Funcional</option>
                <option value="Definición" className="bg-slate-900 text-white">Definición</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rutina-desc" className="block text-xs font-bold text-slate-400 mb-1.5">Descripción (opcional)</label>
            <input
              id="rutina-desc"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej: Rutina de 4 días enfocada en sobrecarga progresiva"
              className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm"
            />
          </div>

          {/* Días y Ejercicios */}
          <div className="pt-3 border-t border-slate-800/80">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-400">
                Días de entrenamiento ({dias.length})
              </span>
              <button
                type="button"
                onClick={agregarDia}
                className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
              >
                <Plus className="size-3.5" /> Agregar día
              </button>
            </div>

            <div className="space-y-6">
              {dias.map((dia, idx) => (
                <TarjetaDiaRutina
                  key={dia.id}
                  dia={dia}
                  idx={idx}
                  puedeEliminar={dias.length > 1}
                  onEliminarDia={() => eliminarDia(dia.id)}
                  onAbrirBuscador={() => setDiaParaBuscar(dia.id)}
                  onActualizarNombre={(nombre) => actualizarNombreDia(dia.id, nombre)}
                  onAgregarEjercicio={() => agregarEjercicioADia(dia.id)}
                  onActualizarEjercicio={(ejId, campo, valor) => actualizarEjercicio(dia.id, ejId, campo, valor)}
                  onEliminarEjercicio={(ejId) => eliminarEjercicio(dia.id, ejId)}
                  onMoverEjercicio={(desde, hasta) => moverEjercicio(dia.id, desde, hasta)}
                />
              ))}
            </div>
          </div>

          {errorValidacion && (
            <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorValidacion}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl border border-slate-700 bg-slate-800/50 px-5 text-sm font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-[color,background-color] duration-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-11 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-[color,background-color,transform] duration-200 active:scale-95"
            >
              {esEdicion ? 'Guardar cambios' : 'Guardar rutina'}
            </button>
          </div>
        </form>

        {diaParaBuscar && (
          <ModalBuscarEjercicioVideoteca
            diaNombre={dias.find((d) => d.id === diaParaBuscar)?.nombre}
            videosTecnica={videosTecnica}
            onSeleccionar={(video) => {
              agregarEjercicioDesdeVideoteca(diaParaBuscar, video.titulo)
            }}
            onClose={() => setDiaParaBuscar(null)}
          />
        )}
      </div>
    </div>
  )
}
