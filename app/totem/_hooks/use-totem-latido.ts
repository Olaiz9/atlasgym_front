'use client'

import { useEffect, useCallback } from 'react'
import { apiTotemLatido, getStoredTotemSecret, isApiRuntimeEnabled } from '@/lib/api-client'
import { leerOutboxTotem } from '@/lib/totem-offline'
import { INTERVALO_LATIDO_MS } from '@/lib/totem-estado'

// Señal de vida: si deja de llegar en horario de apertura, los titulares ven "El tótem no tiene señal"
export function useTotemLatido() {
  const enviarLatido = useCallback(async () => {
    if (!isApiRuntimeEnabled() || !getStoredTotemSecret()) return
    try {
      await apiTotemLatido(leerOutboxTotem().length)
    } catch {
      // Sin conexión: justamente eso es lo que el servidor va a notar
    }
  }, [])

  useEffect(() => {
    enviarLatido()
    const intvLatido = setInterval(enviarLatido, INTERVALO_LATIDO_MS)
    return () => clearInterval(intvLatido)
  }, [enviarLatido])
}
