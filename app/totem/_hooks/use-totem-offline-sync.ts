'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import {
  API_BASE_URL,
  apiSyncTotemOutbox,
  esErrorDeRed,
  getStoredTotemSecret,
  isApiRuntimeEnabled,
} from '@/lib/api-client'
import {
  guardarPadronCacheTotem,
  leerOutboxTotem,
  leerPadronCacheTotem,
  removerEventosSincronizadosOutbox,
  verificarClaveTerminal,
} from '@/lib/totem-offline'
import { EstadoTerminal } from '../_components/types'

export function useTotemOfflineSync() {
  const [pendientesOutbox, setPendientesOutbox] = useState(0)
  const [padronSincronizadoCount, setPadronSincronizadoCount] = useState(0)
  // Estado REAL de la terminal (antes decía "Terminal activa" siempre, aunque la clave fuera incorrecta)
  const [estadoTerminal, setEstadoTerminal] = useState<EstadoTerminal>('VERIFICANDO')
  const sincronizandoOutboxRef = useRef(false)

  const sincronizarPadronCache = useCallback(async () => {
    if (!isApiRuntimeEnabled()) return false
    const secreto = getStoredTotemSecret()
    if (!secreto) {
      setEstadoTerminal('SIN_VINCULAR')
      return false
    }
    const res = await verificarClaveTerminal(secreto, API_BASE_URL)
    if (res.estado === 'VALIDA') {
      guardarPadronCacheTotem(res.padron)
      setPadronSincronizadoCount(res.padron.length)
      setEstadoTerminal('VINCULADA')
      return true
    }
    setEstadoTerminal(res.estado === 'INVALIDA' ? 'CLAVE_INVALIDA' : 'SIN_CONEXION')
    return false
  }, [])

  const vaciarColaOutbox = useCallback(async () => {
    if (!isApiRuntimeEnabled() || sincronizandoOutboxRef.current) return
    const cola = leerOutboxTotem()
    setPendientesOutbox(cola.length)
    if (cola.length === 0) return

    sincronizandoOutboxRef.current = true
    try {
      const res = await apiSyncTotemOutbox(
        cola.map((e) => ({
          clientEventId: e.clientEventId,
          dni: e.dni,
          fecha: e.fecha,
          hora: e.hora,
        }))
      )
      if (Array.isArray(res?.clientEventIdsProcesados)) {
        const restantes = removerEventosSincronizadosOutbox(res.clientEventIdsProcesados)
        setPendientesOutbox(restantes.length)
        // El servidor aceptó la cola con nuestra clave: hay conexión y la terminal es válida
        setEstadoTerminal('VINCULADA')
      }
    } catch (err: unknown) {
      // Sigue offline (reintenta solo) o el servidor rechazó la clave
      if (esErrorDeRed(err)) {
        setEstadoTerminal('SIN_CONEXION')
      } else if (err instanceof Error && (err.message.includes('no autorizado') || err.message.includes('HTTP 403'))) {
        setEstadoTerminal('CLAVE_INVALIDA')
      }
    } finally {
      sincronizandoOutboxRef.current = false
    }
  }, [])

  useEffect(() => {
    const cacheExistente = leerPadronCacheTotem()
    if (cacheExistente) setPadronSincronizadoCount(cacheExistente.length)
    setPendientesOutbox(leerOutboxTotem().length)
    sincronizarPadronCache()
    vaciarColaOutbox()

    const onOnline = () => {
      vaciarColaOutbox()
      sincronizarPadronCache()
    }
    window.addEventListener('online', onOnline)

    const intvOutbox = setInterval(vaciarColaOutbox, 15000)
    const intvPadron = setInterval(sincronizarPadronCache, 300000)
    return () => {
      window.removeEventListener('online', onOnline)
      clearInterval(intvOutbox)
      clearInterval(intvPadron)
    }
  }, [sincronizarPadronCache, vaciarColaOutbox])

  return {
    pendientesOutbox,
    setPendientesOutbox,
    padronSincronizadoCount,
    setPadronSincronizadoCount,
    estadoTerminal,
    setEstadoTerminal,
    vaciarColaOutbox,
  }
}
