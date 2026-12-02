'use client'

import { HORARIOS_ATLAS } from '@/lib/constants';
import Link from 'next/link';
import Image from 'next/image';
import { useMemo } from 'react';
import { ChevronRight, Dumbbell, Play } from 'lucide-react';
import { useAppData } from '@/lib/store';
import { Ejercicio, obtenerMaxPeriodoCubiertoAlumno, UsuarioSesion } from '@/lib/types';
import { EstadoCuentaEtiqueta } from '@/components/estado-cuenta-etiqueta';
import { calcularVencimientoCuota, fechaLocalHoy } from '@/lib/date-utils';
import { diaInicialDeRutina } from '@/lib/rutina-utils';
import { BotonPerfilMovil } from '@/components/modal-perfil';
import { calcularConstanciaAlumno, calcularSemanaAlumno } from '@/lib/asistencia-utils';
import { capitalizar } from './capitalizar';
import { Separador } from './separador';
import { TuSemana } from './tu-semana';


// ---------- Home personalizado para el Alumno ----------
export function HomeAlumno({ usuario, fechaHoy }: { usuario: UsuarioSesion; fechaHoy: Date | null }) {
  const { alumnos, planes, asistencias, sesionesEntrenamiento, getEstadoCuenta, getPagosDeAlumno, getRutinaDeAlumno, getAvisosParaUsuario } = useAppData()
  const alumno = usuario.alumnoId ? alumnos.find((a) => a.id === usuario.alumnoId) : undefined
  const constancia = useMemo(
    () => calcularConstanciaAlumno(asistencias, alumno?.id),
    [asistencias, alumno?.id]
  )
  const plan =
    (alumno?.planId ? planes.find((p) => p.id === alumno.planId) : undefined) ||
    planes.find((p) => p.nombre.trim().toLowerCase() === (alumno?.plan || '').trim().toLowerCase())
  const semana = useMemo(
    () => calcularSemanaAlumno(asistencias, alumno?.id, plan?.diasPorSemana ?? alumno?.plan),
    [asistencias, alumno?.id, plan?.diasPorSemana, alumno?.plan]
  )
  const estadoCuenta = alumno ? getEstadoCuenta(alumno.id) : 'AL_DIA'
  const rutina = alumno ? getRutinaDeAlumno(alumno.id) : undefined
  const indiceDia = rutina && alumno ? diaInicialDeRutina(rutina, sesionesEntrenamiento, alumno.id, fechaLocalHoy()) : 0
  const dia = rutina?.dias[indiceDia]
  const avisos = getAvisosParaUsuario(usuario)
  const pagos = alumno ? getPagosDeAlumno(alumno.id).filter((p) => p.estado !== 'ANULADO') : []
  const vencimiento = calcularVencimientoCuota(estadoCuenta, fechaHoy || undefined, obtenerMaxPeriodoCubiertoAlumno(pagos))
  const planTexto = semana.limite ? `${semana.limite} ${semana.limite === 1 ? 'día' : 'días'}` : alumno?.plan || 'Sin plan'
  const detalleEjercicio = (ej: Ejercicio) =>
    ej.tipoSerie === 'BI_SERIE'
      ? `Bi-serie, ${ej.series} vueltas`
      : ej.tipoSerie === 'DROP_SET'
      ? `Drop set, ${ej.series} series`
      : `${ej.series} series de ${ej.repeticiones}`

  return (
    <>
      <header className="flex items-center justify-between px-5 pb-2 pt-5 md:hidden">
        <Image src="/logo-atlas-blanco.png" alt="ATLAS Gym" width={120} height={67} className="h-[26px] w-auto object-contain" priority />
        <BotonPerfilMovil />
      </header>

      <div className="mx-auto flex max-w-[1200px] flex-col gap-3.5 px-5 pb-28 pt-1.5 md:gap-8 md:px-14 md:pb-16 md:pt-12">
        <header>
          <p className="mb-2 hidden text-sm text-[#8296BB] md:block">
            {fechaHoy
              ? capitalizar(fechaHoy.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Argentina/Buenos_Aires' }))
              : ' '}
          </p>
          <h1 className="text-[34px] font-extrabold uppercase leading-[.95] text-white md:text-[40px] md:font-bold md:leading-none">
            Hola, {usuario.nombre.split(' ')[0]}
          </h1>
        </header>

        <div className="flex flex-col gap-3.5 md:gap-8 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-col gap-3.5 md:gap-8 lg:flex-[2]">
            <div className="order-2 md:order-1">
              {/* Celular: la rutina es un solo botón grande */}
              <Link href="/rutinas" className="flex items-center gap-3.5 rounded-2xl bg-blue-600 p-4 text-white md:hidden">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Dumbbell className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] opacity-85">Mi rutina de hoy</span>
                  <span className="block truncate font-display text-2xl font-bold uppercase">{dia?.nombre ?? rutina?.nombre ?? 'Sin rutina asignada'}</span>
                  <span className="block text-[13px] opacity-85">
                    {dia ? `${dia.ejercicios.length} ejercicios` : 'Consultá a tu profesor'}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0" />
              </Link>

              <section aria-labelledby="titulo-rutina-hoy" className="hidden flex-col gap-5 rounded-[20px] border border-[#22396A] bg-[#162A50] p-7 md:flex">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-sm text-[#8296BB]">
                      Mi rutina de hoy{rutina && rutina.dias.length > 1 ? `, día ${indiceDia + 1} de ${rutina.dias.length}` : ''}
                    </p>
                    <h2 id="titulo-rutina-hoy" className="mt-1.5 text-[26px] font-semibold text-white">{dia?.nombre ?? rutina?.nombre ?? 'Sin rutina asignada'}</h2>
                    <p className="mt-1 text-sm text-[#8296BB]">{dia ? `${dia.ejercicios.length} ejercicios` : 'Consultá a tu profesor'}</p>
                  </div>
                  <Link href="/rutinas" className="flex h-[52px] items-center gap-2.5 rounded-[14px] bg-blue-600 px-5 font-semibold text-white transition-colors hover:bg-blue-500">
                    <Play className="size-4 fill-current" />
                    {rutina ? 'Empezar entrenamiento' : 'Ver rutinas'}
                  </Link>
                </div>
                {dia && dia.ejercicios.length > 0 && (
                  <ol className="border-t border-[#22396A]">
                    {dia.ejercicios.slice(0, 5).map((ej, i) => (
                      <li key={ej.id} className="flex min-h-12 items-center gap-4 border-b border-[#22396A] last:border-0">
                        <span className="w-6 text-sm text-[#8296BB]">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-slate-100">{ej.nombre}</span>
                        <span className="text-sm text-[#8296BB]">{detalleEjercicio(ej)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            <div className="order-1 md:order-2">
              <TuSemana semana={semana} entrenosMes={constancia.entrenosMes} ultimaVisita={constancia.ultimaVisita} />
            </div>
          </div>

          <aside aria-label="Tu cuenta y el gimnasio" className="flex min-w-0 flex-col gap-3.5 md:gap-8 lg:flex-1">
            <section aria-labelledby="titulo-mi-cuota" className="flex flex-col gap-2.5 rounded-2xl bg-[#162A50] p-4 md:border md:border-[#22396A] md:bg-transparent md:px-5">
              <div className="flex items-center justify-between gap-3">
                <h2 id="titulo-mi-cuota" className="text-[17px] font-bold text-white md:text-lg md:font-semibold">Mi cuota</h2>
                <EstadoCuentaEtiqueta estado={estadoCuenta} />
              </div>
              <div className="flex justify-between gap-3 text-[15px]">
                <span className="text-slate-400">Plan</span>
                <span className="text-right text-slate-100">
                  {planTexto}
                  {plan && (
                    <>
                      <Separador />${plan.precio.toLocaleString('es-AR')} / mes
                    </>
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-[15px]">
                <span className="text-slate-400">Próximo vencimiento</span>
                <span className="text-right text-slate-100">{vencimiento}</span>
              </div>
              <Link href="/finanzas" className="flex min-h-11 items-center text-sm font-semibold text-blue-400 hover:text-blue-300">
                Ver mis pagos y cómo transferir
              </Link>
            </section>

            {avisos.length > 0 && (
              <section aria-labelledby="titulo-avisos-inicio" className="flex flex-col gap-3">
                <div className="hidden items-baseline justify-between md:flex">
                  <h2 id="titulo-avisos-inicio" className="text-lg font-semibold text-white">Avisos</h2>
                  <Link href="/avisos" className="text-sm text-blue-400 hover:text-blue-300">Ver todos</Link>
                </div>
                {avisos.slice(0, 2).map((aviso, i) => (
                  <Link
                    key={aviso.id}
                    href="/avisos"
                    className={`rounded-2xl border border-[#2A4677] bg-[#13254A] px-4 py-3.5 md:border-[#22396A] md:bg-transparent md:px-5 md:py-4 ${i > 0 ? 'hidden md:block' : 'block'}`}
                  >
                    <span className="block text-[13px] font-bold uppercase tracking-[.06em] text-amber-400 md:font-normal md:normal-case md:tracking-normal md:text-[#8296BB]">
                      <span className="md:hidden">Aviso del gimnasio</span>
                      <span className="hidden md:inline">{aviso.fecha}</span>
                    </span>
                    <span className="mt-1 block text-[15px] text-slate-100">{aviso.titulo}</span>
                  </Link>
                ))}
              </section>
            )}

            <section aria-labelledby="titulo-horarios" className="hidden flex-col gap-2 md:flex">
              <h2 id="titulo-horarios" className="text-lg font-semibold text-white">Horarios</h2>
              <p className="text-sm leading-relaxed text-slate-400">
                Lunes a viernes de {HORARIOS_ATLAS.semana}
                <br />
                Sábados de {HORARIOS_ATLAS.sabado}
              </p>
            </section>
          </aside>
        </div>
      </div>
    </>
  )
}
