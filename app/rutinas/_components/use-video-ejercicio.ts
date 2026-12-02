'use client'

import { useState, useMemo, useEffect } from 'react'
import { Ejercicio, VideoTecnica } from '@/lib/types'
import { buscarVideoParaEjercicio } from '@/lib/rutina-utils'

const textoDescanso = (s: number) => (s % 60 === 0 ? `${s / 60} min` : `${s} s`)

export function metaEjercicio(ej: Ejercicio) {
  const partes = [`${ej.series} × ${ej.repeticiones}`]
  if (ej.tipoSerie === 'DROP_SET') partes.push('drop set')
  if (ej.descansoSegundos) partes.push(`descanso ${textoDescanso(ej.descansoSegundos)}`)
  return partes.join(' | ')
}

export function useVideoEjercicio(nombre: string, videos: VideoTecnica[]) {
  const [videoApi, setVideoApi] = useState<VideoTecnica | null>(null)
  useEffect(() => {
    if (!buscarVideoParaEjercicio(nombre, videos) && nombre) {
      let cancelado = false
      fetch(`/api/ejercicios?q=${encodeURIComponent(nombre)}&limit=1`)
        .then((r) => r.json())
        .then((d) => {
          if (!cancelado && d.ejercicios && d.ejercicios.length > 0) {
            setVideoApi(d.ejercicios[0])
          }
        })
        .catch(() => {})
      return () => {
        cancelado = true
      }
    }
  }, [nombre, videos])
  return useMemo(() => buscarVideoParaEjercicio(nombre, videos) || videoApi || undefined, [nombre, videos, videoApi])
}
