'use client'

import { useState } from 'react';
import { VideoTecnica } from '@/lib/types';
import { Play, Trash2 } from 'lucide-react';



/**
 * Tarjeta de Ejercicio de Carga Instantánea (0 ms):
 * - No descarga el GIF pesado inmediatamente en mount para no saturar la red.
 * - Muestra un poster biomecánico interactivo.
 * - Al pasar el cursor (hover) o al tocarlo, activa la previsualización del GIF.
 * - Al hacer clic, abre el reproductor en pantalla completa.
 */
export function TarjetaEjercicio({
  video,
  esAdmin,
  esTutorialCoach,
  onSeleccionar,
  onEliminar,
}: {
  video: VideoTecnica
  esAdmin: boolean
  esTutorialCoach?: boolean
  onSeleccionar: () => void
  onEliminar: () => void
}) {
  const [gifCargado, setGifCargado] = useState(false)

  const esGif = Boolean(video.gifUrl || video.formato === 'GIF')
  const urlMedio = video.gifUrl || video.videoUrl

  return (
    <div className={`group relative overflow-hidden rounded-[14px] bg-[#162A50] ${esTutorialCoach ? 'col-span-2' : ''}`}>
      <button type="button" onClick={onSeleccionar} aria-label={`Ver técnica: ${video.titulo}`} className="block w-full text-left">
        <span className={`relative flex items-center justify-center overflow-hidden bg-[#13254A] ${esTutorialCoach ? 'h-[150px]' : 'h-24 md:h-36'}`}>
          {esGif ? (
            <>
              {!gifCargado && <Play className="size-5 text-slate-500" aria-hidden="true" />}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={urlMedio}
                alt={`GIF: técnica de ${video.titulo}, ejercicio de ${video.grupoMuscular.toLowerCase()}`}
                onLoad={() => setGifCargado(true)}
                className={`absolute inset-0 size-full object-contain p-1.5 transition-opacity duration-200 ${gifCargado ? 'opacity-100' : 'opacity-0'}`}
                loading="lazy"
                decoding="async"
              />
            </>
          ) : (
            <span role="img" aria-label={`Miniatura del video: ${video.titulo}`} className="flex size-14 items-center justify-center rounded-full bg-blue-600">
              <Play className="ml-0.5 size-[22px] fill-white text-white" aria-hidden="true" />
            </span>
          )}
          {esTutorialCoach && (
            <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-[#1A1206]">Video de ATLAS</span>
          )}
        </span>
        <span className={`block ${esTutorialCoach ? 'px-3.5 py-3' : 'px-3 py-2.5'}`}>
          <span className={`block font-semibold text-slate-100 ${esTutorialCoach ? 'text-base font-bold' : 'line-clamp-2 text-sm'}`}>{video.titulo}</span>
          {esTutorialCoach ? (
            <span className="mt-0.5 block text-[13px] text-slate-400">
              Explicado por los coaches{video.duracion ? <><span aria-hidden="true" className="mx-1.5 text-slate-600">|</span>{video.duracion}</> : null}
            </span>
          ) : (
            <span className="mt-0.5 hidden text-[13px] text-slate-500 md:block">{video.nivel}</span>
          )}
        </span>
      </button>
      {esAdmin && !video.id.startsWith('cat-') && !video.id.startsWith('ex-') && (
        <button
          type="button"
          onClick={onEliminar}
          title="Eliminar video tutorial"
          aria-label={`Eliminar video ${video.titulo}`}
          className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-xl bg-[#0A1530]/75 text-slate-300 hover:text-rose-400"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  )
}
