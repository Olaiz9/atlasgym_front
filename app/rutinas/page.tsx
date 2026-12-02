'use client'

import { useState, useMemo } from 'react'
import { useAppData } from '@/lib/store'
import { Rutina } from '@/lib/types'
import {
  Dumbbell,
  Plus,
  Edit3,
  UserPlus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Search,
  Copy,
} from 'lucide-react'
import { useToast } from '@/components/ui/toast'
import { useEscapeKey } from '@/lib/use-escape-key'
import { ModalConfirmarEliminarRutina } from './_components/modal-confirmar-eliminar-rutina'
import { ModalAsignarRutina } from './_components/modal-asignar-rutina'
import { ModalNuevaRutina } from './_components/modal-nueva-rutina'
import { EstadoSinRutina } from './_components/estado-sin-rutina'
import { VistaMiRutinaAlumno } from './_components/vista-mi-rutina-alumno'

const OBJETIVOS = ['TODOS', 'Hipertrofia', 'Fuerza', 'Adaptación', 'Funcional']

export default function RutinasPage() {
  const { rutinas, alumnos, videosTecnica, usuarioActual, agregarRutina, actualizarRutina, asignarRutinaAAlumno, eliminarRutina, getRutinaDeAlumno } =
    useAppData()
  const { toast } = useToast()

  const [filtroObjetivo, setFiltroObjetivo] = useState('TODOS')
  const [busqueda, setBusqueda] = useState('')
  const [modalNuevaAbierto, setModalNuevaAbierto] = useState(false)
  const [rutinaAEditar, setRutinaAEditar] = useState<Rutina | null>(null)
  const [rutinaAAsignar, setRutinaAAsignar] = useState<Rutina | null>(null)
  const [rutinaAEliminar, setRutinaAEliminar] = useState<Rutina | null>(null)
  const [diaExpandido, setDiaExpandido] = useState<Record<string, boolean>>({})

  useEscapeKey(() => {
    if (modalNuevaAbierto) setModalNuevaAbierto(false)
    if (rutinaAEditar) setRutinaAEditar(null)
    if (rutinaAAsignar) setRutinaAAsignar(null)
    if (rutinaAEliminar) setRutinaAEliminar(null)
  }, modalNuevaAbierto || !!rutinaAEditar || !!rutinaAAsignar || !!rutinaAEliminar)

  const handleDuplicarRutina = (rutina: Rutina) => {
    const copia: Omit<Rutina, "id"> = {
      nombre: `${rutina.nombre} (Copia)`,
      descripcion: rutina.descripcion || "",
      objetivo: rutina.objetivo,
      esGenerica: true,
      dias: rutina.dias.map((d) => ({
        ...d,
        id: crypto.randomUUID(),
        ejercicios: d.ejercicios.map((e) => ({
          ...e,
          id: crypto.randomUUID(),
        })),
      })),
    };
    const nueva = agregarRutina(copia);
    toast(`Rutina "${nueva.nombre}" duplicada con éxito`, "success");
  };

  // Filtrado de rutinas para el admin
  const rutinasFiltradas = useMemo(() => {
    return rutinas.filter((r) => {
      const matchObj = filtroObjetivo === 'TODOS' || r.objetivo.toLowerCase() === filtroObjetivo.toLowerCase()
      const matchBusqueda =
        r.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        (r.descripcion && r.descripcion.toLowerCase().includes(busqueda.toLowerCase()))
      return matchObj && matchBusqueda
    })
  }, [rutinas, filtroObjetivo, busqueda])

  if (!usuarioActual) {
    return null
  }

  // Si es ALUMNO, le mostramos directamente su rutina asignada
  if (usuarioActual.rol === 'ALUMNO') {
    const miRutina = usuarioActual.alumnoId ? getRutinaDeAlumno(usuarioActual.alumnoId) : undefined
    if (!miRutina) {
      return <EstadoSinRutina usuario={usuarioActual} />
    }
    return <VistaMiRutinaAlumno rutina={miRutina} usuario={usuarioActual} />
  }

  const toggleDia = (diaId: string) => {
    setDiaExpandido((prev) => ({ ...prev, [diaId]: !prev[diaId] }))
  }

  const toggleTodosDias = (rutina: Rutina) => {
    const estanTodosExpandidos = rutina.dias.every((d) => diaExpandido[d.id])
    setDiaExpandido((prev) => {
      const siguiente = { ...prev }
      rutina.dias.forEach((d) => {
        siguiente[d.id] = !estanTodosExpandidos
      })
      return siguiente
    })
  }

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 md:px-10 md:py-10 space-y-8">
      {/* Header Admin */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-5xl font-black text-white md:text-6xl">
            Rutinas y entrenamientos
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Creá plantillas genéricas por objetivos o asigná entrenamientos directamente a los alumnos.
          </p>
        </div>
        <button
          onClick={() => setModalNuevaAbierto(true)}
          className="shrink-0 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold h-11 px-6 rounded-xl shadow-lg shadow-blue-600/20 transition-[color,background-color,transform] duration-200 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Nueva rutina
        </button>
      </div>

      {/* Barra de Filtros y Búsqueda */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex gap-2 flex-wrap">
          {OBJETIVOS.map((obj) => (
            <button
              key={obj}
              onClick={() => setFiltroObjetivo(obj)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-[color,background-color] duration-200 active:scale-95 ${
                filtroObjetivo === obj
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                  : 'bg-slate-900/80 text-slate-400 border border-slate-800 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {obj === 'TODOS' ? 'Todas las rutinas' : obj}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="buscar-rutina"
            aria-label="Buscar rutina"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar rutina..."
            className="pl-9 pr-4 h-10 text-sm bg-slate-900 border border-slate-800 text-white rounded-full outline-none transition-[border-color] duration-200 focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/10 w-full sm:w-64 placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Grid de Rutinas */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {rutinasFiltradas.map((rutina) => {
          const alumnosConEstaRutina = alumnos.filter((a) => a.rutinaId === rutina.id)
          const totalEjercicios = rutina.dias.reduce((acc, d) => acc + d.ejercicios.length, 0)

          return (
            <div
              key={rutina.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl backdrop-blur-sm transition-[border-color] duration-200 hover:border-slate-700"
            >
              <div>
                {/* Cabecera de la Tarjeta */}
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600/15 text-blue-400 border border-blue-500/20">
                    <Flame className="size-3" />
                    {rutina.objetivo}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setRutinaAEditar(rutina)}
                      title="Editar rutina"
                      aria-label={`Editar rutina ${rutina.nombre}`}
                      className="text-slate-500 hover:text-blue-400 transition-colors p-1 cursor-pointer"
                    >
                      <Edit3 className="size-4" />
                    </button>
                    <button
                      onClick={() => handleDuplicarRutina(rutina)}
                      title="Duplicar rutina (crear copia)"
                      aria-label={`Duplicar rutina ${rutina.nombre}`}
                      className="text-slate-500 hover:text-blue-400 transition-colors p-1 cursor-pointer"
                    >
                      <Copy className="size-4" />
                    </button>
                    <button
                      onClick={() => setRutinaAEliminar(rutina)}
                      title="Eliminar rutina"
                      aria-label="Eliminar rutina"
                      className="text-slate-500 hover:text-rose-400 transition-colors p-1 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-3 text-xl font-black text-white">{rutina.nombre}</h3>
                {rutina.descripcion && (
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{rutina.descripcion}</p>
                )}

                {/* Métricas rápidas */}
                <div className="mt-4 flex items-center gap-4 py-3 border-y border-slate-800/80 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5 font-bold text-slate-200">
                    <Dumbbell className="size-4 text-blue-400" />
                    {rutina.dias.length} {rutina.dias.length === 1 ? 'Día' : 'Días'}
                  </span>
                  <span>·</span>
                  <span>{totalEjercicios} ejercicios totales</span>
                </div>

                {/* Días y Ejercicios (Desplegable) */}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-500">
                      Estructura por Días ({rutina.dias.length}):
                    </p>
                    {rutina.dias.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleTodosDias(rutina)}
                        aria-label={rutina.dias.every((d) => diaExpandido[d.id]) ? 'Colapsar todos los días' : 'Ver todos los días'}
                        className="text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        {rutina.dias.every((d) => diaExpandido[d.id]) ? 'Colapsar todos' : 'Ver todos'}
                      </button>
                    )}
                  </div>
                  {rutina.dias.map((dia) => {
                    const expandido = !!diaExpandido[dia.id] // Default compacto
                    return (
                      <div
                        key={dia.id}
                        className="rounded-xl border border-slate-800/60 bg-slate-950/50 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleDia(dia.id)}
                          className="w-full flex items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-300 hover:text-white transition-colors"
                        >
                          <span>{dia.nombre}</span>
                          <span className="flex items-center gap-2 text-xs text-slate-500">
                            {dia.ejercicios.length} ejer.
                            {expandido ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                          </span>
                        </button>

                        {expandido && (
                          <div className="px-3.5 pb-3 pt-1 border-t border-slate-800/40 space-y-1.5">
                            {dia.ejercicios.map((ej) => (
                              <div
                                key={ej.id}
                                className="flex items-center justify-between text-xs text-slate-400 gap-2"
                              >
                                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                  <span className="text-slate-300 font-medium truncate">
                                    • {ej.nombre}
                                  </span>
                                  {ej.tipoSerie === 'BI_SERIE' && (
                                    <span className="text-xs font-extrabold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 shrink-0">
                                      Bi-serie
                                    </span>
                                  )}
                                  {ej.tipoSerie === 'DROP_SET' && (
                                    <span className="text-xs font-extrabold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                                      Drop Set
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {ej.descansoSegundos ? (
                                    <span className="text-xs font-mono text-slate-500 flex items-center gap-0.5" title={`Descanso: ${ej.descansoSegundos} segundos`}>
                                      <Clock className="size-2.5 text-blue-400" />
                                      {ej.descansoSegundos}s
                                    </span>
                                  ) : null}
                                  <span className="text-xs font-mono text-slate-400">
                                    {ej.series}x{ej.repeticiones}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Alumnos asignados actualmente */}
                <div className="mt-5">
                  <p className="text-xs font-bold text-slate-500 mb-1.5">
                    Alumnos con esta rutina:
                  </p>
                  {alumnosConEstaRutina.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {alumnosConEstaRutina.map((al) => (
                        <span
                          key={al.id}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-300"
                        >
                          {al.nombre}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500 italic">Todavía no asignada a ningún alumno</span>
                  )}
                </div>
              </div>

              {/* Botón Asignar */}
              <div className="mt-6 pt-4 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setRutinaAAsignar(rutina)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-blue-600 hover:text-white py-2.5 text-xs font-bold text-slate-200 transition-[color,background-color] duration-200 active:scale-95"
                >
                  <UserPlus className="size-4" />
                  Asignar a alumno
                </button>
              </div>
            </div>
          )
        })}

        {rutinasFiltradas.length === 0 && (
          <div className="col-span-full py-16 text-center text-slate-500">
            No se encontraron rutinas con los criterios seleccionados.
          </div>
        )}
      </div>

      {/* Modal: Asignar Rutina a Alumno */}
      {rutinaAAsignar && (
        <ModalAsignarRutina
          rutina={rutinaAAsignar}
          rutinas={rutinas}
          alumnos={alumnos}
          onClose={() => setRutinaAAsignar(null)}
          onConfirm={(alumnoIds) => {
            alumnoIds.forEach((id) => asignarRutinaAAlumno(rutinaAAsignar.id, id))
            if (alumnoIds.length === 1) {
              const al = alumnos.find((a) => a.id === alumnoIds[0])
              toast(`Rutina asignada a ${al?.nombre || 'alumno'}`, 'success')
            } else {
              toast(`Rutina asignada a ${alumnoIds.length} alumnos con éxito`, 'success')
            }
          }}
        />
      )}

      {/* Modal: Confirmar Eliminar Rutina */}
      {rutinaAEliminar && (
        <ModalConfirmarEliminarRutina
          rutina={rutinaAEliminar}
          onCancel={() => setRutinaAEliminar(null)}
          onConfirm={() => {
            eliminarRutina(rutinaAEliminar.id)
            toast(`Rutina "${rutinaAEliminar.nombre}" eliminada`, 'info')
            setRutinaAEliminar(null)
          }}
        />
      )}

      {/* Modal: Crear o Editar Rutina */}
      {(modalNuevaAbierto || rutinaAEditar) && (
        <ModalNuevaRutina
          rutinaAEditar={rutinaAEditar}
          videosTecnica={videosTecnica}
          onClose={() => {
            setModalNuevaAbierto(false)
            setRutinaAEditar(null)
          }}
          onSave={(datos) => {
            if (rutinaAEditar) {
              actualizarRutina(rutinaAEditar.id, datos)
              toast(`Rutina "${datos.nombre}" actualizada con éxito`, 'success')
              setRutinaAEditar(null)
            } else {
              const r = agregarRutina(datos)
              toast(`Rutina "${r.nombre}" creada exitosamente`, 'success')
              setModalNuevaAbierto(false)
            }
          }}
        />
      )}
    </div>
  )
}

function Separador() {
  return <span aria-hidden="true" className="mx-1.5 text-slate-600">|</span>
}
