'use client'

import { useState, useMemo, useEffect } from 'react'
import { VideoTecnica } from '@/lib/types'
import { Plus, Check, X, Search } from 'lucide-react'

// ── Modal para Buscar y Seleccionar Ejercicios de la Videoteca ─────────────
export function ModalBuscarEjercicioVideoteca({
  diaNombre,
  videosTecnica,
  onSeleccionar,
  onClose,
}: {
  diaNombre?: string
  videosTecnica: VideoTecnica[]
  onSeleccionar: (video: VideoTecnica) => void
  onClose: () => void
}) {
  const [busqueda, setBusqueda] = useState('')
  const [grupoSeleccionado, setGrupoSeleccionado] = useState('TODOS')
  const [recientesAgregados, setRecientesAgregados] = useState<Record<string, boolean>>({})
  const [contadorAgregados, setContadorAgregados] = useState(0)

  const GRUPOS = ['TODOS', 'Pecho', 'Espalda', 'Piernas', 'Glúteos', 'Hombros', 'Brazos', 'Core']

  const normalizar = (texto: string) =>
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\bthrusts?\b/g, 'trust')
      .replace(/\btrusts\b/g, 'trust')

  const ejerciciosFiltrados = useMemo(() => {
    const queryNorm = normalizar(busqueda.trim())
    const palabras = queryNorm.split(/\s+/).filter(Boolean)

    return videosTecnica.filter((v) => {
      if (grupoSeleccionado !== 'TODOS' && v.grupoMuscular !== grupoSeleccionado) {
        return false
      }
      if (palabras.length === 0) return true

      const titNorm = normalizar(v.titulo)
      const descNorm = normalizar(v.descripcion || '')
      const gNorm = normalizar(v.grupoMuscular || '')

      return palabras.every((p) => titNorm.includes(p) || descNorm.includes(p) || gNorm.includes(p))
    })
  }, [videosTecnica, busqueda, grupoSeleccionado])

  // Catálogo de ejercicios con GIF (el mismo que muestra la Videoteca). Sin esto, si el gimnasio
  // todavía no cargó videos propios, el buscador quedaba vacío y no se podía agregar nada.
  const [catalogo, setCatalogo] = useState<VideoTecnica[]>([])
  const [totalCatalogo, setTotalCatalogo] = useState(0)
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(true)
  useEffect(() => {
    const control = new AbortController()
    setBuscandoCatalogo(true)
    const espera = setTimeout(() => {
      const params = new URLSearchParams({ limit: '50' })
      if (busqueda.trim()) params.set('q', busqueda.trim())
      if (grupoSeleccionado !== 'TODOS') params.set('grupo', grupoSeleccionado)
      fetch(`/api/ejercicios?${params.toString()}`, { signal: control.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return
          setCatalogo(Array.isArray(data.ejercicios) ? data.ejercicios : [])
          setTotalCatalogo(typeof data.total === 'number' ? data.total : 0)
        })
        .catch(() => {})
        .finally(() => {
          if (!control.signal.aborted) setBuscandoCatalogo(false)
        })
    }, 250)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [busqueda, grupoSeleccionado])

  // Primero los videos del gimnasio; después el catálogo, sin repetir el mismo ejercicio
  const resultados = useMemo(() => {
    const titulos = new Set(ejerciciosFiltrados.map((v) => normalizar(v.titulo)))
    return [...ejerciciosFiltrados, ...catalogo.filter((c) => !titulos.has(normalizar(c.titulo)))]
  }, [ejerciciosFiltrados, catalogo])
  const totalResultados = ejerciciosFiltrados.length + totalCatalogo
  const visibles = useMemo(() => resultados.slice(0, 50), [resultados])

  const handleAgregar = (video: VideoTecnica) => {
    onSeleccionar(video)
    setContadorAgregados((prev) => prev + 1)
    setRecientesAgregados((prev) => ({ ...prev, [video.id]: true }))
    setTimeout(() => {
      setRecientesAgregados((prev) => ({ ...prev, [video.id]: false }))
    }, 1800)
  }

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[60] p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 rounded-3xl shadow-2xl border border-slate-800 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-black text-white">Videoteca de ejercicios</h3>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                {videosTecnica.length.toLocaleString('es-AR')} ejercicios
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {diaNombre ? `Agregando a: ${diaNombre}` : 'Buscá por nombre o grupo muscular para sumarlo a la rutina'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar buscador"
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Buscador y Filtros */}
        <div className="p-4 bg-slate-950/40 border-b border-slate-800 space-y-3">
          <div className="relative">
            <Search className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Escribí para buscar (ej: press banca, sentadilla, curl, dominadas, triceps)..."
              className="w-full pl-10 pr-9 py-2.5 bg-slate-800/80 text-white placeholder:text-slate-500 text-sm font-medium rounded-xl border border-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 shadow-sm"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
                title="Limpiar búsqueda"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Chips de Grupo Muscular */}
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-1 text-xs">
            {GRUPOS.map((grupo) => {
              const activo = grupoSeleccionado === grupo
              return (
                <button
                  key={grupo}
                  type="button"
                  onClick={() => setGrupoSeleccionado(grupo)}
                  className={`px-3 py-1 rounded-lg font-bold whitespace-nowrap transition-colors ${
                    activo
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-800/60 text-slate-300 border border-slate-700 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {grupo === 'TODOS' ? 'Todos los grupos' : grupo}
                </button>
              )
            })}
          </div>
        </div>

        {/* Resultados */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2 divide-y divide-slate-800/80">
          {visibles.length === 0 && buscandoCatalogo ? (
            <p className="py-10 text-center text-sm text-slate-400" role="status">Buscando ejercicios…</p>
          ) : visibles.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="size-12 mx-auto rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
                <Search className="size-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">No encontramos ejercicios coincidentes</p>
                <p className="text-xs text-slate-400 mt-1">
                  Probá buscando con otra palabra clave o limpiando el filtro de grupo muscular.
                </p>
              </div>
              {(busqueda || grupoSeleccionado !== 'TODOS') && (
                <button
                  type="button"
                  onClick={() => {
                    setBusqueda('')
                    setGrupoSeleccionado('TODOS')
                  }}
                  className="text-xs font-bold text-blue-400 hover:text-blue-300 underline"
                >
                  Restablecer filtros
                </button>
              )}
            </div>
          ) : (
            visibles.map((ejercicio) => {
              const agregado = recientesAgregados[ejercicio.id]
              return (
                <div
                  key={ejercicio.id}
                  className="pt-2 first:pt-0 flex items-center justify-between gap-3 hover:bg-slate-800/50 p-2 rounded-xl transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ejercicio.gifUrl || ejercicio.videoUrl}
                      alt={ejercicio.titulo}
                      className="size-14 rounded-lg object-cover bg-slate-800 border border-slate-700 shrink-0"
                      loading="lazy"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 border border-blue-500/25">
                          {ejercicio.grupoMuscular}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                          {ejercicio.nivel}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white group-hover:text-blue-400 transition-colors truncate mt-1">
                        {ejercicio.titulo}
                      </h4>
                      {ejercicio.descripcion && (
                        <p className="text-xs text-slate-400 line-clamp-1">
                          {ejercicio.descripcion}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAgregar(ejercicio)}
                    className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-[background-color,transform,color] active:scale-95 ${
                      agregado
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm'
                    }`}
                  >
                    {agregado ? (
                      <>
                        <Check className="size-3.5" />
                        <span>Agregado</span>
                      </>
                    ) : (
                      <>
                        <Plus className="size-3.5" />
                        <span>Agregar</span>
                      </>
                    )}
                  </button>
                </div>
              )
            })
          )}

          {totalResultados > 50 && (
            <div className="text-center py-3 text-xs text-slate-400 font-medium">
              Mostrando los primeros 50 de {totalResultados} resultados. Escribí más letras para afinar la búsqueda.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-400 font-medium">
            {contadorAgregados > 0 ? (
              <span className="text-emerald-400 font-bold">
                ✓ {contadorAgregados} ejercicio{contadorAgregados > 1 ? 's' : ''} sumado{contadorAgregados > 1 ? 's' : ''}
              </span>
            ) : (
              `${totalResultados} ejercicios disponibles`
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold shadow-md transition-colors"
          >
            Listo, volver a la rutina
          </button>
        </div>
      </div>
    </div>
  )
}
