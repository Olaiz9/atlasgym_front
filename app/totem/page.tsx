// app/totem/page.tsx
'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useAppData } from '@/lib/store'
// Dos llaves con trabajos distintos (decidido para la v1.0.0):
// - PIN de 4 dígitos (ATLAS_TOTEM_PIN, marcado "PIN" abajo): traba de pantalla para que un socio no
//   salga del modo tótem. Se valida en el navegador, así que NO es seguridad.
// - Clave X-Totem-Secret (ATLAS_TOTEM_SECRET): la que el servidor exige para fichar. Esta es la protección real.
import { PIN_TERMINAL_TOTEM_DEFAULT } from '@/lib/constants'
import {
  normalizarDni,
  recortarAsistenciasParaCacheLocal,
  reproducirSonidoFeedback,
} from '@/lib/asistencia-utils'
import {
  apiCheckInTotem,
  esErrorDeRed,
  esFallbackOfflineDemoPermitido,
  isApiRuntimeEnabled,
} from '@/lib/api-client'
import {
  encolarEventoOutboxTotem,
  leerPadronCacheTotem,
  resolverCheckInOfflineConPadron,
} from '@/lib/totem-offline'
import { fechaLocalHoy } from '@/lib/date-utils'
import { useEscapeKey } from '@/lib/use-escape-key'
import { Alumno, RegistroAsistencia } from '@/lib/types'
import { ShieldCheck, Lock, KeyRound, CloudUpload } from 'lucide-react'
import { EstadoTotem, ResultadoFeedback } from './_components/types'
import { PantallaPinTerminal } from './_components/pantalla-pin-terminal'
import { ResultadoIngreso } from './_components/resultado-ingreso'
import { TecladoDni } from './_components/teclado-dni'
import { ModalBloquearTerminal } from './_components/modal-bloquear-terminal'
import { ModalVincularTerminal } from './_components/modal-vincular-terminal'
import { useTotemLatido } from './_hooks/use-totem-latido'
import { useTotemOfflineSync } from './_hooks/use-totem-offline-sync'
import { useTotemAutoReset } from './_hooks/use-totem-auto-reset'
import { useTotemReloj } from './_hooks/use-totem-reloj'

export default function TotemPage() {
  const router = useRouter()
  const { registrarAsistenciaPorDni, usuarioActual, cerrarSesion } = useAppData()
  const [montado, setMontado] = useState(false)
  const [terminalAutorizada, setTerminalAutorizada] = useState(false)
  const [bloqueadaManualmente, setBloqueadaManualmente] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [errorPin, setErrorPin] = useState(false)
  const [mensajeErrorPin, setMensajeErrorPin] = useState('')
  const pinInputRef = useRef(pinInput)

  useEffect(() => {
    pinInputRef.current = pinInput
  }, [pinInput])

  const [mostrarConfirmDesvincular, setMostrarConfirmDesvincular] = useState(false)
  const [dni, setDni] = useState('')
  const [estado, setEstado] = useState<EstadoTotem>('IDLE')
  const [resultado, setResultado] = useState<ResultadoFeedback | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [modalVinculacionAbierto, setModalVinculacionAbierto] = useState(false)
  useEscapeKey(() => setModalVinculacionAbierto(false), modalVinculacionAbierto)

  const inputPinRef = useRef<HTMLInputElement | null>(null)
  const inputDniRef = useRef<HTMLInputElement | null>(null)

  const {
    pendientesOutbox,
    setPendientesOutbox,
    padronSincronizadoCount,
    setPadronSincronizadoCount,
    estadoTerminal,
    setEstadoTerminal,
    vaciarColaOutbox,
  } = useTotemOfflineSync()

  useTotemLatido()
  const { horaActual, fechaActual } = useTotemReloj()

  const limpiarEstadoPantalla = useCallback(() => {
    setDni('')
    setEstado('IDLE')
    setResultado(null)
    setProcesando(false)
  }, [])

  const { tiempoRestante, reiniciarAIdle, iniciarAutoReset } = useTotemAutoReset(limpiarEstadoPantalla)

  // PIN: cargar estado de autorización de pantalla del dispositivo al montar en cliente
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const auth = localStorage.getItem('atlas_totem_terminal_autorizada') === 'true'
      setTerminalAutorizada(auth)
    }
    setMontado(true)
  }, [])

  // En modo tótem no puede quedar abierta la sesión de nadie.
  useEffect(() => {
    if (terminalAutorizada && usuarioActual) cerrarSesion()
  }, [terminalAutorizada, usuarioActual, cerrarSesion])

  const esAutorizada = montado && !bloqueadaManualmente && (terminalAutorizada || (usuarioActual && usuarioActual.rol === 'ADMIN'))

  // Trampa de historial en modo kiosco: evita que el botón "Atrás" de la tablet Android
  // saque al socio de /totem y lo devuelva al panel administrativo.
  useEffect(() => {
    if (!montado || !esAutorizada || typeof window === 'undefined') return
    try {
      window.history.pushState({ totemKiosco: true }, '', '/totem')
    } catch {}
    const bloquearBotonAtras = () => {
      try {
        window.history.pushState({ totemKiosco: true }, '', '/totem')
      } catch {}
    }
    window.addEventListener('popstate', bloquearBotonAtras)
    return () => window.removeEventListener('popstate', bloquearBotonAtras)
  }, [montado, esAutorizada])

  // Auto-enfoque de inputs según pantalla activa (solo en dispositivos con puntero fino / PC,
  // para que en tablets/celulares no se abra solo el teclado virtual nativo de Android/iOS).
  useEffect(() => {
    if (!montado) return
    const esPantallaTactil =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches
    if (esPantallaTactil) return
    if (!esAutorizada) {
      inputPinRef.current?.focus()
    } else if (estado === 'IDLE') {
      inputDniRef.current?.focus()
    }
  }, [montado, esAutorizada, estado])

  const procesarNuevoPin = useCallback((nuevoPin: string) => {
    if (nuevoPin.length === 4) {
      const pinEsperado = process.env.NEXT_PUBLIC_TOTEM_PIN || PIN_TERMINAL_TOTEM_DEFAULT
      if (nuevoPin === pinEsperado) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('atlas_totem_terminal_autorizada', 'true')
        }
        setBloqueadaManualmente(false)
        setTerminalAutorizada(true)
        setPinInput('')
        setErrorPin(false)
        setMensajeErrorPin('')
      } else {
        setErrorPin(true)
        setMensajeErrorPin('PIN incorrecto. Consulte al administrador.')
        setTimeout(() => {
          setPinInput('')
          setErrorPin(false)
          setMensajeErrorPin('')
        }, 900)
      }
    }
  }, [])

  const manejarDigitoPin = useCallback((digito: string) => {
    const actual = pinInputRef.current
    if (actual.length >= 4) return
    const nuevo = actual + digito
    setPinInput(nuevo)
    setErrorPin(false)
    setMensajeErrorPin('')
    procesarNuevoPin(nuevo)
  }, [procesarNuevoPin])

  const manejarBorrarPin = useCallback(() => {
    setPinInput((prev) => prev.slice(0, -1))
    setErrorPin(false)
    setMensajeErrorPin('')
  }, [])

  const manejarLimpiarPin = useCallback(() => {
    setPinInput('')
    setErrorPin(false)
    setMensajeErrorPin('')
  }, [])

  const volverAlInicio = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.location.href = '/'
    } else {
      router.push('/')
    }
  }, [router])

  const desvincularTerminal = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('atlas_totem_terminal_autorizada')
    }
    setTerminalAutorizada(false)
    setBloqueadaManualmente(true)
    setMostrarConfirmDesvincular(false)
    setPinInput('')
    setDni('')
    setEstado('IDLE')
  }

  const manejarEnvio = useCallback(
    async (dniAEnviar?: string) => {
      const valorDni = normalizarDni(dniAEnviar || dni)
      if (!valorDni || procesando) return

      setProcesando(true)

      // 1. Fuente primaria de verdad: Backend Spring Boot / MySQL (/api/asistencias/totem).
      // Garantiza que una tablet dedicada de Tótem consulte siempre el estado real de cuota
      // y registre el ingreso en la base central sin depender de sesiones locales.
      if (isApiRuntimeEnabled()) {
        try {
          const backRes = await apiCheckInTotem(valorDni)
          const alumnoRemoto: Alumno | undefined = backRes.nombreAlumno
            ? {
                id: String(backRes.alumnoId ?? valorDni),
                nombre: backRes.nombreAlumno,
                dni: backRes.alumnoDni || valorDni,
                plan: backRes.planNombre || 'Pase Libre',
                fechaAlta: fechaLocalHoy(),
                activo: true,
                tieneRutina: false,
              }
            : undefined

          if (backRes.ok && alumnoRemoto) {
            const estadoRemoto = backRes.estadoCuenta || 'AL_DIA'
            const nuevaAsistencia: RegistroAsistencia = {
              id: String(backRes.asistenciaId ?? `asist-${Date.now()}`),
              alumnoId: alumnoRemoto.id,
              alumnoNombre: alumnoRemoto.nombre,
              alumnoDni: alumnoRemoto.dni || valorDni,
              fecha: fechaLocalHoy(),
              hora:
                backRes.horaIngreso?.slice(0, 5) ||
                new Date().toLocaleTimeString('es-AR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                  timeZone: 'America/Argentina/Buenos_Aires',
                }),
              timestamp: Date.now(),
              estadoCuenta: estadoRemoto,
              planNombre: alumnoRemoto.plan,
              metodo: 'DNI_TOTEM',
              asistenciasSemana: backRes.asistenciasSemana ?? undefined,
              limiteDiasSemana:
                backRes.limiteDiasSemana !== undefined ? backRes.limiteDiasSemana : undefined,
              excedeLimiteSemanal: backRes.excedeLimiteSemanal ?? undefined,
            }

            try {
              const raw = localStorage.getItem('atlas_asistencias_v2')
              const prev: RegistroAsistencia[] = raw ? JSON.parse(raw) : []
              const sinDuplicado = prev.filter((item) => item.id !== nuevaAsistencia.id)
              const actualizadas = recortarAsistenciasParaCacheLocal(
                [nuevaAsistencia, ...sinDuplicado],
                fechaLocalHoy(),
                7,
                500
              )
              localStorage.setItem('atlas_asistencias_v2', JSON.stringify(actualizadas))
              if (typeof BroadcastChannel !== 'undefined') {
                const bc = new BroadcastChannel('atlas_asistencias_channel')
                bc.postMessage({ tipo: 'NUEVA_ASISTENCIA', asistencias: actualizadas })
                bc.close()
              }
            } catch {}

            vaciarColaOutbox()

            if (estadoRemoto === 'AL_DIA') {
              setEstado('EXITO')
              reproducirSonidoFeedback('EXITO')
            } else {
              setEstado('ALERTA')
              reproducirSonidoFeedback('ALERTA')
            }
            setResultado({
              alumno: alumnoRemoto,
              estadoCuenta: estadoRemoto,
            })
            iniciarAutoReset()
            return
          }

          if (backRes.yaRegistrado && alumnoRemoto) {
            setEstado('ALERTA')
            reproducirSonidoFeedback('ALERTA')
            setResultado({
              alumno: alumnoRemoto,
              estadoCuenta: backRes.estadoCuenta || 'AL_DIA',
              motivo: backRes.motivo || 'Tu sesión de entrenamiento continúa activa.',
              esDuplicado: true,
            })
            iniciarAutoReset()
            return
          }

          setEstado('ERROR')
          reproducirSonidoFeedback('ERROR')
          setResultado({
            alumno: alumnoRemoto,
            motivo: backRes.motivo || 'DNI no encontrado en la base de socios.',
          })
          iniciarAutoReset()
          return
        } catch (err: unknown) {
          // Si el servidor respondió con un error HTTP explícito (ej: 403 clave de tótem o 429 límite),
          // mostrar el motivo real en lugar de simular falsamente "DNI no encontrado".
          if (!esErrorDeRed(err)) {
            const detalle =
              err instanceof Error && err.message
                ? err.message
                : 'No se pudo procesar el ingreso en este momento.'
            if (detalle.includes('no autorizado') || detalle.includes('HTTP 403')) {
              setEstadoTerminal('CLAVE_INVALIDA')
            }
            setEstado('ERROR')
            reproducirSonidoFeedback('ERROR')
            setResultado({
              tituloError: 'Terminal pendiente de autorización',
              motivo: detalle,
            })
            iniciarAutoReset()
            return
          }
          // Solo si hay corte de red / backend apagado, caemos al padrón offline real + cola Outbox
          setEstadoTerminal('SIN_CONEXION')
        }
      }

      // 2. Respaldo offline real usando el padrón mínimo sincronizado desde MySQL + cola Outbox idempotente
      const padronCache = leerPadronCacheTotem()
      if (padronCache !== null) {
        let asistenciasLocales: RegistroAsistencia[] = []
        try {
          const raw = localStorage.getItem('atlas_asistencias_v2')
          if (raw) asistenciasLocales = JSON.parse(raw)
        } catch {}

        const resOffline = resolverCheckInOfflineConPadron(
          valorDni,
          padronCache,
          asistenciasLocales,
          Date.now(),
          fechaLocalHoy()
        )

        if (resOffline.ok && resOffline.alumno && resOffline.asistenciaLocal && resOffline.eventoOutbox) {
          const colaActualizada = encolarEventoOutboxTotem(resOffline.eventoOutbox)
          setPendientesOutbox(colaActualizada.length)

          try {
            const actualizadas = recortarAsistenciasParaCacheLocal(
              [resOffline.asistenciaLocal, ...asistenciasLocales],
              fechaLocalHoy(),
              7,
              500
            )
            localStorage.setItem('atlas_asistencias_v2', JSON.stringify(actualizadas))
            if (typeof BroadcastChannel !== 'undefined') {
              const bc = new BroadcastChannel('atlas_asistencias_channel')
              bc.postMessage({ tipo: 'NUEVA_ASISTENCIA', asistencias: actualizadas })
              bc.close()
            }
          } catch {}

          if (resOffline.estadoCuenta === 'AL_DIA') {
            setEstado('EXITO')
            reproducirSonidoFeedback('EXITO')
          } else {
            setEstado('ALERTA')
            reproducirSonidoFeedback('ALERTA')
          }
          setResultado({
            alumno: resOffline.alumno,
            estadoCuenta: resOffline.estadoCuenta,
          })
          iniciarAutoReset()
          return
        }

        if (resOffline.yaRegistrado && resOffline.alumno) {
          setEstado('ALERTA')
          reproducirSonidoFeedback('ALERTA')
          setResultado({
            alumno: resOffline.alumno,
            estadoCuenta: resOffline.estadoCuenta,
            motivo: resOffline.motivo,
            esDuplicado: true,
          })
          iniciarAutoReset()
          return
        }

        setEstado('ERROR')
        reproducirSonidoFeedback('ERROR')
        setResultado({
          alumno: resOffline.alumno,
          motivo: resOffline.motivo || 'DNI no encontrado en el padrón sincronizado.',
        })
        iniciarAutoReset()
        return
      }

      if (!esFallbackOfflineDemoPermitido({ yaSincronizadoConBackend: false })) {
        setEstado('ERROR')
        reproducirSonidoFeedback('ERROR')
        setResultado({
          tituloError: 'Sin conexión con el servidor central',
          motivo:
            'No hay conexión de red y esta terminal aún no sincronizó el padrón offline. Vinculá la clave de terminal cuando vuelva la red.',
        })
        iniciarAutoReset()
        return
      }

      // 3. Respaldo exclusivamente para entorno de desarrollo local sin backend / Vitest
      const res = registrarAsistenciaPorDni(valorDni, { omitirApiRemota: true })

      if (res.ok && res.alumno) {
        if (res.estadoCuenta === 'AL_DIA') {
          setEstado('EXITO')
          reproducirSonidoFeedback('EXITO')
        } else {
          setEstado('ALERTA')
          reproducirSonidoFeedback('ALERTA')
        }
        setResultado({
          alumno: res.alumno,
          estadoCuenta: res.estadoCuenta,
        })
        iniciarAutoReset()
        return
      }

      if (res.yaRegistrado && res.alumno) {
        setEstado('ALERTA')
        reproducirSonidoFeedback('ALERTA')
        setResultado({
          alumno: res.alumno,
          estadoCuenta: res.estadoCuenta,
          motivo: res.motivo,
          esDuplicado: true,
        })
        iniciarAutoReset()
        return
      }

      setEstado('ERROR')
      reproducirSonidoFeedback('ERROR')
      setResultado({
        alumno: res.alumno,
        motivo: res.motivo || 'DNI no encontrado en la base de socios.',
      })
      iniciarAutoReset()
    },
    [dni, procesando, registrarAsistenciaPorDni, iniciarAutoReset, vaciarColaOutbox, setEstadoTerminal, setPendientesOutbox]
  )

  // Manejo de teclado físico y lectores de DNI / códigos de barra por hardware
  useEffect(() => {
    if (!montado) return

    if (!esAutorizada) {
      const manejarKeyPin = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.altKey || e.metaKey) return
        if (e.target instanceof HTMLInputElement) return

        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault()
          manejarDigitoPin(e.key)
        } else if (e.key === 'Backspace') {
          e.preventDefault()
          manejarBorrarPin()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          manejarLimpiarPin()
        }
      }
      window.addEventListener('keydown', manejarKeyPin)
      return () => window.removeEventListener('keydown', manejarKeyPin)
    }

    const manejarKeyDown = (e: KeyboardEvent) => {
      if (modalVinculacionAbierto) return
      if (e.target instanceof HTMLInputElement && e.key !== 'Enter' && e.key !== 'Escape') {
        return
      }

      if (estado !== 'IDLE') {
        if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') {
          e.preventDefault()
          reiniciarAIdle()
        }
        return
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        setDni((prev) => (prev.length < 9 ? prev + e.key : prev))
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        setDni((prev) => prev.slice(0, -1))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        manejarEnvio()
      } else if (e.key === 'Escape' || e.key === 'Delete') {
        e.preventDefault()
        setDni('')
      }
    }

    window.addEventListener('keydown', manejarKeyDown)
    return () => window.removeEventListener('keydown', manejarKeyDown)
  }, [montado, estado, manejarEnvio, reiniciarAIdle, esAutorizada, manejarDigitoPin, manejarBorrarPin, manejarLimpiarPin, modalVinculacionAbierto])

  const agregarDigito = (d: string) => {
    if (estado !== 'IDLE') return
    setDni((prev) => (prev.length < 9 ? prev + d : prev))
  }

  const borrarUltimo = () => {
    if (estado !== 'IDLE') return
    setDni((prev) => prev.slice(0, -1))
  }

  const limpiar = () => {
    if (estado !== 'IDLE') return
    setDni('')
  }

  if (!montado) {
    return (
      <main className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-2 border-blue-500/20 border-t-blue-500" />
          <p className="text-xs text-slate-400 font-medium">Iniciando terminal ATLAS...</p>
        </div>
      </main>
    )
  }

  if (!esAutorizada) {
    return (
      <PantallaPinTerminal
        inputPinRef={inputPinRef}
        pinInput={pinInput}
        pinInputRef={pinInputRef}
        errorPin={errorPin}
        mensajeErrorPin={mensajeErrorPin}
        onDigito={manejarDigitoPin}
        onBorrar={manejarBorrarPin}
        onLimpiar={manejarLimpiarPin}
        onChangePin={(val) => {
          setPinInput(val)
          setErrorPin(false)
          setMensajeErrorPin('')
        }}
        onVolverAlInicio={volverAlInicio}
      />
    )
  }

  return (
    <main className="h-dvh max-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-3 sm:p-5 select-none overflow-hidden">
      {/* CABECERA KIOSCO */}
      <header className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-3 max-w-6xl w-full mx-auto shrink-0">
        <div className="flex items-center gap-3">
          <Image
            src="/logo-atlas-blanco.png"
            alt="ATLAS GYM"
            width={140}
            height={60}
            className="h-7 sm:h-9 w-auto object-contain drop-shadow"
            priority
          />
          <span className="text-xs font-black bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2.5 py-0.5 rounded-full">
            Terminal de asistencias
          </span>
        </div>

        {/* Reloj y Estado */}
        <div className="flex items-center gap-3 sm:gap-4 text-right">
          <div className="hidden sm:block">
            <p className="text-xl sm:text-2xl font-black tracking-tight font-mono text-white">{horaActual || '--:--:--'}</p>
            <p className="text-xs font-medium text-slate-400 capitalize">{fechaActual}</p>
          </div>
          <div className="flex items-center gap-2">
            {pendientesOutbox > 0 && (
              <button
                type="button"
                onClick={() => vaciarColaOutbox()}
                title="Reintentar sincronización de ingresos registrados sin Internet"
                className="flex items-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 px-2.5 py-1.5 text-amber-300 text-xs font-bold cursor-pointer"
              >
                <CloudUpload className="size-3.5 shrink-0" />
                <span>{pendientesOutbox} pend. sync</span>
              </button>
            )}
            {(() => {
              const badge = {
                VERIFICANDO: { texto: 'Verificando…', punto: 'bg-slate-400', ping: false, borde: 'border-slate-800' },
                VINCULADA: { texto: 'Terminal vinculada', punto: 'bg-emerald-500', ping: true, borde: 'border-slate-800' },
                SIN_CONEXION: { texto: 'Sin conexión · modo offline', punto: 'bg-amber-400', ping: false, borde: 'border-amber-500/40' },
                CLAVE_INVALIDA: { texto: 'Clave de terminal inválida', punto: 'bg-rose-500', ping: false, borde: 'border-rose-500/50' },
                SIN_VINCULAR: { texto: 'Terminal sin vincular', punto: 'bg-rose-500', ping: false, borde: 'border-rose-500/50' },
              }[estadoTerminal]
              return (
                <div
                  role="status"
                  className={`flex items-center gap-2 rounded-xl bg-slate-900/90 border ${badge.borde} px-3 py-1.5 shadow-sm`}
                >
                  <span className="relative flex size-2.5">
                    {badge.ping && (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    )}
                    <span className={`relative inline-flex rounded-full size-2.5 ${badge.punto}`}></span>
                  </span>
                  <span className="text-xs font-bold text-slate-300">{badge.texto}</span>
                </div>
              )
            })()}
            {/* PIN: bloquear la pantalla del tótem */}
            <button
              type="button"
              onClick={() => setMostrarConfirmDesvincular(true)}
              title="Bloquear pantalla del tótem"
              aria-label="Bloquear pantalla del tótem"
              className="p-2 rounded-xl border border-slate-800 bg-slate-900/90 text-slate-400 hover:text-rose-400 hover:border-rose-500/30 transition-colors"
            >
              <Lock className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Sin señal: los ingresos se guardan en la tablet y se envían solos */}
      {estadoTerminal === 'SIN_CONEXION' && (
        <div
          role="status"
          className="max-w-6xl w-full mx-auto mt-3 rounded-xl bg-amber-300 text-amber-950 px-4 py-2.5 text-sm md:text-base font-bold flex items-center justify-center gap-2 shrink-0"
        >
          <CloudUpload className="size-5 shrink-0" />
          <span>
            Sin conexión: los ingresos se guardan y se envían solos al volver el Wi-Fi
            {pendientesOutbox > 0 ? ` (${pendientesOutbox} en espera)` : ''}
          </span>
        </div>
      )}

      {/* CONTENIDO PRINCIPAL: dos mitades en tablet (mensaje a la izquierda, teclado a la derecha) */}
      <section className="flex-1 min-h-0 w-full max-w-6xl mx-auto py-4 md:py-8 flex flex-col md:flex-row gap-5 md:gap-12 overflow-hidden">
        <ResultadoIngreso
          estado={estado}
          dni={dni}
          resultado={resultado}
          tiempoRestante={tiempoRestante}
          inputDniRef={inputDniRef}
          onDniChange={setDni}
        />

        <TecladoDni
          estado={estado}
          dniLength={dni.length}
          procesando={procesando}
          onAgregarDigito={agregarDigito}
          onLimpiar={limpiar}
          onBorrarUltimo={borrarUltimo}
          onEnviar={() => manejarEnvio()}
          onReiniciar={reiniciarAIdle}
        />
      </section>

      {/* PIE DE PÁGINA KIOSCO */}
      <footer className="flex items-center justify-between border-t border-slate-900 pt-2 sm:pt-3 max-w-6xl w-full mx-auto text-xs sm:text-xs text-slate-500 shrink-0">
        <div className="flex items-center gap-2.5">
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-blue-400" />
            <span>Terminal kiosco protegida por ATLAS GYM</span>
          </p>
          <button
            type="button"
            onClick={() => setModalVinculacionAbierto(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 hover:bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
            title="Configurar clave local de terminal (solo administradores)"
          >
            <KeyRound className="size-3" />
            <span>
              {padronSincronizadoCount > 0
                ? `Offline listo (${padronSincronizadoCount})`
                : 'Vincular terminal'}
            </span>
          </button>
        </div>
        <p className="text-xs sm:text-xs hidden sm:block">Soporte táctil y teclado físico habilitados</p>
      </footer>

      {/* MODAL CONFIRMACIÓN BLOQUEO / DESVINCULAR (PROTEGIDO POR PIN DE 4 DÍGITOS) */}
      {mostrarConfirmDesvincular && (
        <ModalBloquearTerminal
          onBloquear={desvincularTerminal}
          onSalirAlLogin={() => {
            if (typeof window !== 'undefined') {
              localStorage.removeItem('atlas_totem_terminal_autorizada')
            }
            setTerminalAutorizada(false)
            setMostrarConfirmDesvincular(false)
            router.push('/login')
          }}
          onCerrar={() => setMostrarConfirmDesvincular(false)}
        />
      )}

      {modalVinculacionAbierto && (
        <ModalVincularTerminal
          onVinculada={async (padronCount) => {
            setTerminalAutorizada(true)
            setPadronSincronizadoCount(padronCount)
            setEstadoTerminal('VINCULADA')
            await vaciarColaOutbox()
          }}
          onCerrar={() => setModalVinculacionAbierto(false)}
        />
      )}
    </main>
  )
}
