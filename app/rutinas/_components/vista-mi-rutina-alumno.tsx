'use client'

import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useAppData } from '@/lib/store'
import { Rutina, Ejercicio, RegistroSerie, SesionEjercicio } from '@/lib/types'
import { ejercicioDeSesionPrevia, obtenerBorradorEntrenamiento, diaInicialDeRutina, limpiarBorradoresObsoletos, getClaveBorradorEntrenamiento } from '@/lib/rutina-utils'
import { fechaLocalHoy } from '@/lib/date-utils'
import { reproducirSonidoFinDescanso, desbloquearAudioDescanso } from '@/lib/asistencia-utils'
import {
  ChevronDown,
  Clock,
  Check,
  X,
  CheckCircle2,
  Play,
  Pause,
  Volume2,
  ChevronLeft,
} from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import { Separador } from './separador'
import { FilaEjercicio } from './fila-ejercicio'
import { PanelEjercicio } from './panel-ejercicio'
import { ModalConfirmarIncompleto } from './modal-confirmar-incompleto'

// ── Vista dedicada para el Alumno en Rutinas ────────────────────────────────
export function VistaMiRutinaAlumno({ rutina, usuario }: { rutina: Rutina; usuario: any }) {
  const { guardarSesion, getUltimaSesion, sesionesEntrenamiento, videosTecnica } = useAppData()
  const alumnoId = usuario?.alumnoId || 'a1'

  // Clave de almacenamiento local para persistir el progreso en curso del alumno
  const claveBorrador = useMemo(
    () => getClaveBorradorEntrenamiento(alumnoId, rutina.id, fechaLocalHoy()),
    [alumnoId, rutina.id]
  )

  // Estado del día activo (restaura borrador si existía)
  const [diaActivo, setDiaActivo] = useState<number>(() =>
    diaInicialDeRutina(rutina, sesionesEntrenamiento, alumnoId, fechaLocalHoy())
  )
  const [diaElegidoAMano, setDiaElegidoAMano] = useState(
    () => obtenerBorradorEntrenamiento(alumnoId, rutina.id, fechaLocalHoy())?.diaElegidoAMano === true
  )

  const [guardado, setGuardado] = useState(false)
  const [modalIncompletoAbierto, setModalIncompletoAbierto] = useState(false)
  const [ejercicioActivo, setEjercicioActivo] = useState(0)
  const [entrenando, setEntrenando] = useState(false)
  const [listaAbierta, setListaAbierta] = useState(false)

  // Temporizador de descanso automático entre series
  const [temporizador, setTemporizador] = useState<{
    ejercicioNombre: string
    segundosRestantes: number
    totalSegundos: number
    activo: boolean
    notificado: boolean
  } | null>(null)

  const descansoNotificado = useRef(false)

  const iniciarDescanso = useCallback((ejercicioNombre: string, segundos: number) => {
    desbloquearAudioDescanso()
    descansoNotificado.current = false
    setTemporizador({
      ejercicioNombre,
      segundosRestantes: segundos,
      totalSegundos: segundos,
      activo: true,
      notificado: false,
    })
  }, [])

  useEffect(() => {
    if (!temporizador || !temporizador.activo) return

    if (temporizador.segundosRestantes <= 0) {
      if (!temporizador.notificado && !descansoNotificado.current) {
        descansoNotificado.current = true
        reproducirSonidoFinDescanso()
        setTemporizador((prev) => (prev ? { ...prev, notificado: true, activo: false } : null))
      }
      return
    }

    const timer = setInterval(() => {
      setTemporizador((prev) => {
        if (!prev || !prev.activo) return prev
        const nuevosSegundos = prev.segundosRestantes - 1
        return {
          ...prev,
          segundosRestantes: Math.max(0, nuevosSegundos),
        }
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [temporizador])

  const dia = rutina.dias[diaActivo] ?? rutina.dias[0]

  // Sesión previa para el día activo
  const sesionPrevia = useMemo(
    () => (dia ? getUltimaSesion(alumnoId, rutina.id, dia.id) : undefined),
    [dia, getUltimaSesion, alumnoId, rutina.id]
  )

  // Estado de series indexado por id de día (restaura borrador si existe para no perder progreso ante navegación o refresco)
  const [seriesPorDia, setSeriesPorDia] = useState<Record<string, Record<string, RegistroSerie[]>>>(() => {
    const hoy = fechaLocalHoy()
    limpiarBorradoresObsoletos(hoy)

    const borrador = obtenerBorradorEntrenamiento(alumnoId, rutina.id, hoy)
    if (borrador && borrador.seriesPorDia) {
      return borrador.seriesPorDia
    }

    const inicial: Record<string, Record<string, RegistroSerie[]>> = {}
    rutina.dias.forEach((d) => {
      const prevDia = getUltimaSesion(alumnoId, rutina.id, d.id)
      const diaInicial: Record<string, RegistroSerie[]> = {}
      d.ejercicios.forEach((ej) => {
        const prevEj = ejercicioDeSesionPrevia(prevDia?.ejercicios, ej)
        diaInicial[ej.id] = Array.from({ length: ej.series }, (_, i) => ({
          serieNumero: i + 1,
          kg: prevEj?.series[i]?.kg ?? 0,
          reps: prevEj?.series[i]?.reps ?? 0,
          completada: false,
        }))
      })
      inicial[d.id] = diaInicial
    })
    return inicial
  })

  // Persistir automáticamente el progreso en tiempo real ante cualquier cambio
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        claveBorrador,
        JSON.stringify({
          diaActivo,
          diaElegidoAMano,
          seriesPorDia,
          fecha: fechaLocalHoy(),
          actualizadoEn: Date.now(),
        })
      )
    } catch {}
  }, [claveBorrador, diaActivo, diaElegidoAMano, seriesPorDia])

  // Obtener las series del día activo
  const seriesPorEjercicio = useMemo(() => {
    if (!dia) return {}
    return seriesPorDia[dia.id] ?? {}
  }, [dia, seriesPorDia])

  // Cambiar de día preservando el estado de cada día
  const handleCambioDia = useCallback(
    (index: number) => {
      setDiaActivo(index)
      setGuardado(false)
      const nuevoDia = rutina.dias[index]
      if (!nuevoDia) return

      // Si por alguna razón el nuevo día no tiene estado aún, inicializarlo sin tocar los demás
      setSeriesPorDia((prev) => {
        if (prev[nuevoDia.id]) return prev
        const prevDia = getUltimaSesion(usuario.alumnoId || 'a1', rutina.id, nuevoDia.id)
        const diaInicial: Record<string, RegistroSerie[]> = {}
        nuevoDia.ejercicios.forEach((ej) => {
          const prevEj = ejercicioDeSesionPrevia(prevDia?.ejercicios, ej)
          diaInicial[ej.id] = Array.from({ length: ej.series }, (_, i) => ({
            serieNumero: i + 1,
            kg: prevEj?.series[i]?.kg ?? 0,
            reps: prevEj?.series[i]?.reps ?? 0,
            completada: false,
          }))
        })
        return { ...prev, [nuevoDia.id]: diaInicial }
      })
    },
    [rutina, getUltimaSesion, usuario.alumnoId]
  )

  const handleChangeSeries = useCallback((ejercicioId: string, series: RegistroSerie[]) => {
    if (!dia) return
    setSeriesPorDia((prev) => ({
      ...prev,
      [dia.id]: {
        ...(prev[dia.id] ?? {}),
        [ejercicioId]: series,
      },
    }))
    setGuardado(false)
  }, [dia])

  // Progreso de ejercicios del día
  const { completados, total } = useMemo(() => {
    if (!dia) return { completados: 0, total: 0 }
    let completados = 0
    dia.ejercicios.forEach((ej) => {
      const series = seriesPorEjercicio[ej.id] ?? []
      if (series.length > 0 && series.every((s) => s.completada)) completados++
    })
    return { completados, total: dia.ejercicios.length }
  }, [dia, seriesPorEjercicio])

  // Conteo total de series completadas vs totales
  const seriesTotales = useMemo(() => {
    if (!dia) return { completadas: 0, total: 0 }
    let completadas = 0
    let totalSeries = 0
    dia.ejercicios.forEach((ej) => {
      totalSeries += ej.series
      const series = seriesPorEjercicio[ej.id] ?? []
      completadas += series.filter((s) => s.completada).length
    })
    return { completadas, total: totalSeries }
  }, [dia, seriesPorEjercicio])

  const ejecutarGuardado = useCallback(() => {
    if (!dia || !usuario.alumnoId) return
    const ejerciciosSesion: SesionEjercicio[] = dia.ejercicios.map((ej) => ({
      ejercicioId: ej.id,
      nombre: ej.nombre,
      series: seriesPorEjercicio[ej.id] ?? [],
    }))
    guardarSesion({
      alumnoId: usuario.alumnoId,
      rutinaId: rutina.id,
      diaId: dia.id,
      fecha: fechaLocalHoy(),
      ejercicios: ejerciciosSesion,
    })
    setGuardado(true)
  }, [dia, seriesPorEjercicio, guardarSesion, usuario.alumnoId, rutina.id])

  const handleGuardar = useCallback(() => {
    if (!dia) return
    const incompleto = completados < total
    if (incompleto) {
      setModalIncompletoAbierto(true)
    } else {
      ejecutarGuardado()
    }
  }, [dia, completados, total, ejecutarGuardado])

  // Al guardar, en celular se vuelve a la lista del día
  useEffect(() => {
    if (guardado) setEntrenando(false)
  }, [guardado])

  const ejercicios = dia?.ejercicios ?? []
  const indiceActual = Math.min(ejercicioActivo, Math.max(0, ejercicios.length - 1))
  const ejercicioActual = ejercicios[indiceActual]
  const esUltimo = indiceActual === ejercicios.length - 1
  const seriesDe = (ej: Ejercicio) => seriesPorEjercicio[ej.id] ?? []
  const estaCompleto = (ej: Ejercicio) => seriesDe(ej).length > 0 && seriesDe(ej).every((s) => s.completada)
  const irA = (i: number) => {
    setEjercicioActivo(i)
    setEntrenando(true)
    setListaAbierta(false)
  }
  const terminar = () => {
    if (seriesTotales.completadas > 0) handleGuardar()
    else setEntrenando(false)
  }
  // fixed y no sticky: <main> tiene overflow-x-hidden y el sticky se calcula contra él, no contra la pantalla.
  const claseBarra = 'fixed inset-x-0 bottom-[76px] z-10 border-t border-[#1E3663] bg-slate-950 px-5 py-3 md:static md:border-0 md:bg-transparent md:p-0 lg:hidden'

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-3.5 px-5 pb-24 pt-[22px] md:px-10 md:pb-6 lg:gap-6 lg:pb-12 lg:pt-8">
      <header className={`${entrenando ? 'hidden lg:flex' : 'flex'} flex-col gap-3.5 lg:flex-row lg:flex-wrap lg:items-end lg:justify-between`}>
        <div>
          <p className="text-[13px] font-semibold text-slate-500 lg:mb-1.5 lg:text-sm">
            {rutina.nombre}
            {rutina.objetivo && (
              <>
                <Separador />
                {rutina.objetivo}
              </>
            )}
          </p>
          <h1 className="mt-0.5 text-[34px] font-extrabold uppercase leading-[.95] text-white lg:text-[44px]">Mi rutina</h1>
          {rutina.descripcion && <p className="mt-1.5 hidden max-w-2xl text-sm text-slate-400 lg:block">{rutina.descripcion}</p>}
        </div>
        <div role="tablist" aria-label="Días de la rutina" className="grid auto-cols-fr grid-flow-col gap-1.5 rounded-xl bg-[#13254A] p-1 lg:flex">
          {rutina.dias.map((d, index) => {
            const activo = diaActivo === index
            const series = seriesPorDia[d.id] ?? {}
            const terminado = d.ejercicios.length > 0 && d.ejercicios.every((ej) => (series[ej.id] ?? []).length > 0 && series[ej.id].every((s) => s.completada))
            return (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={activo}
                aria-label={d.nombre}
                onClick={() => {
                  handleCambioDia(index)
                  setDiaElegidoAMano(true)
                  setEjercicioActivo(0)
                }}
                className={`flex h-11 items-center justify-center gap-1 rounded-[10px] text-sm lg:px-[18px] lg:text-[15px] ${
                  activo ? 'bg-blue-600 font-bold text-white' : 'font-semibold text-slate-300'
                }`}
              >
                Día {index + 1}
                {terminado && <Check className="size-3.5 text-[#5BE3A0]" aria-label="terminado" />}
              </button>
            )
          })}
        </div>
      </header>

      {dia && (
        <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-[minmax(320px,1fr)_minmax(0,1.6fr)] lg:items-start lg:gap-5">
          <section aria-labelledby="titulo-dia" className={`${entrenando ? 'hidden lg:flex' : 'flex'} flex-col gap-2.5 lg:gap-2 lg:rounded-[20px] lg:border lg:border-[#22396A] lg:bg-[#162A50] lg:p-[18px]`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-slate-400 lg:px-1 lg:pb-2">
              <h2 id="titulo-dia" className="font-bold text-slate-100 lg:text-lg">{dia.nombre}</h2>
              <span className="text-[13px]">
                <span className="lg:hidden">{dia.ejercicios.length} ejercicios</span>
                <span className="hidden lg:inline">{completados} de {total} hecho</span>
              </span>
            </div>
            <div aria-hidden="true" className="mx-1 mb-2 hidden h-1.5 overflow-hidden rounded-full bg-[#0E1B36] lg:block">
              <span className="block h-full bg-[#5BE3A0]" style={{ width: `${total > 0 ? (completados / total) * 100 : 0}%` }} />
            </div>
            <ol className="flex flex-col gap-2.5 lg:gap-2">
              {ejercicios.map((ej, i) => (
                <FilaEjercicio
                  key={ej.id}
                  ejercicio={ej}
                  index={i}
                  series={seriesDe(ej)}
                  activo={i === indiceActual}
                  videos={videosTecnica}
                  onElegir={() => irA(i)}
                />
              ))}
            </ol>
            {ejercicios.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Este día todavía no tiene ejercicios.</p>}
          </section>

          {!entrenando && ejercicios.length > 0 && (
            <div className={claseBarra}>
              {guardado && (
                <p role="status" className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#5BE3A0]">
                  <CheckCircle2 className="size-4" />
                  {completados === total ? 'Entrenamiento completado' : 'Progreso parcial guardado'}
                </p>
              )}
              <button
                type="button"
                onClick={() => irA(Math.max(0, ejercicios.findIndex((ej) => !estaCompleto(ej))))}
                className="flex h-[54px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-blue-600 text-[17px] font-bold text-white"
              >
                <Play className="size-[18px] fill-current" />
                {seriesTotales.completadas > 0 ? 'Seguir entrenamiento' : 'Empezar entrenamiento'}
              </button>
            </div>
          )}

          {ejercicioActual && (
            <section aria-label="Entrenamiento en curso" className={`${entrenando ? 'flex' : 'hidden lg:flex'} flex-col gap-4 lg:gap-[18px] lg:rounded-[20px] lg:border lg:border-[#22396A] lg:bg-[#162A50] lg:p-[22px]`}>
              <div className="flex items-center gap-1 lg:hidden">
                <button type="button" onClick={() => setListaAbierta(true)} aria-label="Ver todos los ejercicios de hoy" className="min-h-12 flex-1 text-left text-slate-100">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    Ejercicio {indiceActual + 1} de {ejercicios.length}
                    <ChevronDown className="size-4" />
                  </span>
                  <span aria-hidden="true" className="mt-2 flex gap-1">
                    {ejercicios.map((ej, i) => (
                      <span key={ej.id} className={`h-[5px] flex-1 rounded-full ${i === indiceActual ? 'bg-blue-400' : estaCompleto(ej) ? 'bg-[#5BE3A0]' : 'bg-[#1E3663]'}`} />
                    ))}
                  </span>
                </button>
                <button type="button" onClick={terminar} className="min-h-12 px-3 text-sm text-slate-300">Terminar</button>
              </div>

              <PanelEjercicio
                key={ejercicioActual.id}
                ejercicio={ejercicioActual}
                seriesData={seriesDe(ejercicioActual)}
                sesionPrevia={ejercicioDeSesionPrevia(sesionPrevia?.ejercicios, ejercicioActual)}
                videos={videosTecnica}
                onChange={(series) => handleChangeSeries(ejercicioActual.id, series)}
                onIniciarDescanso={iniciarDescanso}
              />

              {guardado && (
                <p role="status" className="hidden items-center justify-end gap-1.5 text-sm font-semibold text-[#5BE3A0] lg:flex">
                  <CheckCircle2 className="size-4" />
                  {completados === total ? 'Entrenamiento completado' : 'Progreso parcial guardado'}
                </p>
              )}
              <div className="fixed inset-x-0 bottom-[76px] z-10 grid grid-cols-[1fr_1.7fr] gap-2.5 border-t border-[#1E3663] bg-slate-950 px-5 py-3 md:static md:border-0 md:bg-transparent md:p-0 lg:flex lg:justify-end">
                <button
                  type="button"
                  onClick={() => setEjercicioActivo(indiceActual - 1)}
                  disabled={indiceActual === 0}
                  className="flex h-14 items-center justify-center gap-1.5 rounded-[14px] border border-[#2A4677] text-[15px] font-medium text-slate-100 disabled:opacity-40 lg:h-[50px] lg:px-4"
                >
                  <ChevronLeft className="size-[18px]" />
                  Anterior
                </button>
                <button type="button" onClick={handleGuardar} className="hidden h-[50px] rounded-xl border border-[#2A4677] px-[18px] text-[15px] font-semibold text-slate-100 lg:block">
                  Guardar y terminar acá
                </button>
                <button
                  type="button"
                  onClick={() => (esUltimo ? handleGuardar() : setEjercicioActivo(indiceActual + 1))}
                  className="h-14 rounded-[14px] bg-blue-600 px-3 font-semibold text-white hover:bg-blue-500 lg:h-[50px] lg:rounded-xl lg:px-[22px] lg:text-[15px] lg:font-bold"
                >
                  {esUltimo ? 'Finalizar entrenamiento' : 'Siguiente ejercicio'}
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {listaAbierta && dia && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#060D1F]/70 lg:hidden" onClick={() => setListaAbierta(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-lista"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full flex-col gap-1.5 overflow-y-auto rounded-t-3xl bg-[#13254A] px-5 pb-6 pt-2.5"
          >
            <span aria-hidden="true" className="mb-2 h-[5px] w-11 shrink-0 self-center rounded-full bg-slate-700" />
            <div className="flex items-center justify-between">
              <h2 id="titulo-lista" className="text-lg font-semibold text-white">Ejercicios de hoy</h2>
              <button type="button" onClick={() => setListaAbierta(false)} aria-label="Cerrar lista" className="flex size-12 items-center justify-center rounded-xl text-slate-300">
                <X className="size-5" />
              </button>
            </div>
            <p className="mb-1.5 text-sm text-[#8296BB]">Tocá uno para ir directo. Lo que ya marcaste queda guardado.</p>
            {ejercicios.map((ej, i) => {
              const hechas = seriesDe(ej).filter((s) => s.completada).length
              const totalSeries = seriesDe(ej).length
              const estado =
                i === indiceActual
                  ? `Ahora, ${hechas} de ${totalSeries} series`
                  : estaCompleto(ej)
                  ? 'Hecho'
                  : hechas > 0
                  ? `${hechas} de ${totalSeries} series`
                  : 'Pendiente'
              return (
                <button
                  key={ej.id}
                  type="button"
                  onClick={() => irA(i)}
                  aria-current={i === indiceActual ? 'step' : undefined}
                  className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 py-1.5 text-left ${
                    i === indiceActual ? 'border-slate-700 bg-[#1E3663]' : 'border-transparent'
                  }`}
                >
                  <span className="w-6 text-[15px] text-[#8296BB]">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-slate-100">{ej.nombre}</span>
                    <span className="block text-[13px] text-[#8296BB]">{estado}</span>
                  </span>
                </button>
              )
            })}
          </section>
        </div>
      )}

      {/* Barra Flotante de Temporizador de Descanso Automático */}
      {temporizador && (
        <div className="fixed bottom-[160px] left-1/2 z-40 w-[94%] max-w-md -translate-x-1/2 animate-in slide-in-from-bottom-5 duration-200 lg:bottom-6">
          <div
            className={`rounded-2xl border p-3.5 sm:p-4 shadow-2xl backdrop-blur-xl transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] ${
              temporizador.segundosRestantes === 0
                ? 'bg-emerald-950/95 border-emerald-500/80 shadow-emerald-900/50'
                : 'bg-slate-900/95 border-blue-500/50 shadow-blue-950/60'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`size-10 sm:size-11 rounded-xl flex items-center justify-center shrink-0 font-mono font-black text-sm border ${
                    temporizador.segundosRestantes === 0
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 animate-bounce'
                      : 'bg-blue-500/20 text-blue-400 border-blue-500/40'
                  }`}
                >
                  {temporizador.segundosRestantes === 0 ? (
                    <Volume2 className="size-5" />
                  ) : (
                    <Clock className="size-5" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-xs font-bold text-slate-400 truncate">
                    {temporizador.segundosRestantes === 0
                      ? '¡Tiempo cumplido!'
                      : 'Descanso en progreso'}
                  </p>
                  <p className="text-xs sm:text-sm font-black text-white truncate">
                    {temporizador.ejercicioNombre}
                  </p>
                </div>
              </div>

              {/* Cuenta regresiva digital */}
              <div className="text-right shrink-0">
                <span
                  className={`font-mono text-xl sm:text-2xl font-black ${
                    temporizador.segundosRestantes === 0
                      ? 'text-emerald-400 animate-pulse'
                      : temporizador.segundosRestantes <= 10
                      ? 'text-amber-400'
                      : 'text-blue-400'
                  }`}
                >
                  {Math.floor(temporizador.segundosRestantes / 60)}:
                  {(temporizador.segundosRestantes % 60).toString().padStart(2, '0')}
                </span>
              </div>

              {/* Controles del temporizador */}
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {temporizador.segundosRestantes > 0 && (
                  <>
                    <Tooltip content={temporizador.activo ? 'Pausar descanso' : 'Reanudar descanso'}>
                      <button
                        type="button"
                        onClick={() =>
                          setTemporizador((prev) =>
                            prev ? { ...prev, activo: !prev.activo } : null
                          )
                        }
                        className="size-8 sm:size-8.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {temporizador.activo ? (
                          <Pause className="size-3.5 sm:size-4" />
                        ) : (
                          <Play className="size-3.5 sm:size-4" />
                        )}
                      </button>
                    </Tooltip>
                    <Tooltip content="Sumar 15 segundos">
                      <button
                        type="button"
                        onClick={() =>
                          setTemporizador((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  segundosRestantes: prev.segundosRestantes + 15,
                                  totalSegundos: Math.max(prev.totalSegundos, prev.segundosRestantes + 15),
                                }
                              : null
                          )
                        }
                        className="h-8 px-2 sm:px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                      >
                        +15s
                      </button>
                    </Tooltip>
                  </>
                )}
                <Tooltip content="Cerrar temporizador">
                  <button
                    type="button"
                    onClick={() => setTemporizador(null)}
                    className="size-8 sm:size-8.5 rounded-lg bg-slate-800/80 hover:bg-rose-900/60 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </Tooltip>
              </div>
            </div>

            {/* Barra de progreso animada */}
            <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-2.5">
              <div
                className={`h-full transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] duration-200 rounded-full ${
                  temporizador.segundosRestantes === 0
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-blue-500 to-emerald-400'
                }`}
                style={{
                  width: `${
                    temporizador.totalSegundos > 0
                      ? Math.min(
                          100,
                          ((temporizador.totalSegundos - temporizador.segundosRestantes) /
                            temporizador.totalSegundos) *
                            100
                        )
                      : 100
                  }%`,
                }}
              />
            </div>

            {temporizador.segundosRestantes === 0 && (
              <p className="text-center text-xs font-bold text-emerald-300 mt-2 animate-pulse">
                ¡Descanso completado! Preparate para tu próxima serie.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal de confirmación para guardado parcial / incompleto */}
      {modalIncompletoAbierto && dia && (
        <ModalConfirmarIncompleto
          completados={completados}
          totalEjercicios={total}
          seriesCompletadas={seriesTotales.completadas}
          totalSeries={seriesTotales.total}
          onConfirmar={ejecutarGuardado}
          onClose={() => setModalIncompletoAbierto(false)}
        />
      )}
    </div>
  )
}
