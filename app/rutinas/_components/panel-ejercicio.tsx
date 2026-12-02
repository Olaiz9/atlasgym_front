'use client'

import { useState } from 'react'
import { Ejercicio, RegistroSerie, SesionEjercicio, VideoTecnica } from '@/lib/types'
import { Check, Play } from 'lucide-react'
import { ModalVideoTecnica } from './modal-video-tecnica'
import { Separador } from './separador'
import { metaEjercicio, useVideoEjercicio } from './use-video-ejercicio'

export function PanelEjercicio({
  ejercicio,
  seriesData,
  sesionPrevia,
  videos,
  onChange,
  onIniciarDescanso,
}: {
  ejercicio: Ejercicio
  seriesData: RegistroSerie[]
  sesionPrevia: SesionEjercicio | undefined
  videos: VideoTecnica[]
  onChange: (series: RegistroSerie[]) => void
  onIniciarDescanso: (ejercicioNombre: string, segundos: number) => void
}) {
  const video = useVideoEjercicio(ejercicio.nombre, videos)
  const [videoAbierto, setVideoAbierto] = useState(false)
  const esGif = Boolean(video && (video.gifUrl || video.formato === 'GIF'))
  const cambiarSerie = (numSerie: number, campo: 'kg' | 'reps', valor: number) =>
    onChange(seriesData.map((s) => (s.serieNumero === numSerie ? { ...s, [campo]: valor } : s)))
  const alternarSerie = (numSerie: number) => {
    const vaACompletar = !seriesData.find((s) => s.serieNumero === numSerie)?.completada
    onChange(seriesData.map((s) => (s.serieNumero === numSerie ? { ...s, completada: !s.completada } : s)))
    if (vaACompletar) onIniciarDescanso(ejercicio.nombre, ejercicio.descansoSegundos || 60)
  }
  const claseInput =
    'h-11 w-full rounded-[10px] border border-[#2A4677] bg-[#0E1B36] text-center text-base text-slate-100 outline-none focus:border-blue-400'
  const columnas = 'grid grid-cols-[34px_minmax(0,1fr)_68px_56px_48px] items-center gap-1.5 sm:grid-cols-[40px_minmax(0,1fr)_80px_72px_48px] sm:gap-2'

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap lg:gap-5">
        <div className="relative flex h-[168px] flex-1 basis-64 items-center justify-center overflow-hidden rounded-2xl bg-[#13254A] text-[13px] text-[#8296BB] lg:h-[220px]">
          {video && esGif ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={video.gifUrl || video.videoUrl}
              alt={`GIF de la técnica de ${ejercicio.nombre}${video.descripcion ? `: ${video.descripcion}` : ''}`}
              className="size-full object-contain p-2"
            />
          ) : video ? (
            <button type="button" onClick={() => setVideoAbierto(true)} aria-label={`Ver video de técnica de ${ejercicio.nombre}`} className="flex size-14 items-center justify-center rounded-full bg-blue-600 text-white">
              <Play className="ml-0.5 size-[22px] fill-current" />
            </button>
          ) : (
            'Sin video de técnica cargado'
          )}
        </div>
        <div className="flex flex-1 basis-56 flex-col gap-2">
          <h2 className="font-display text-[32px] font-bold uppercase leading-none text-white">{ejercicio.nombre}</h2>
          <p className="text-sm text-[#8296BB]">
            {ejercicio.tipoSerie === 'BI_SERIE' && (
              <>
                Bi-serie
                <Separador />
              </>
            )}
            {metaEjercicio(ejercicio)}
          </p>
          <div className="flex flex-wrap gap-x-4">
            {video && (
              <button type="button" onClick={() => setVideoAbierto(true)} className="h-11 text-sm font-semibold text-blue-400">Ver técnica completa</button>
            )}
            {ejercicio.descansoSegundos ? (
              <button type="button" onClick={() => onIniciarDescanso(ejercicio.nombre, ejercicio.descansoSegundos || 60)} className="h-11 text-sm font-semibold text-blue-400">
                Iniciar descanso
              </button>
            ) : null}
          </div>
          {ejercicio.notas && <p className="text-sm text-slate-300">{ejercicio.notas}</p>}
          {video?.consejosClave && video.consejosClave.length > 0 && (
            <div className="hidden lg:block">
              <h3 className="mb-1 text-[13px] font-bold uppercase tracking-[.06em] text-slate-500">Tips de técnica</h3>
              <ul className="list-disc pl-[18px] text-[15px] leading-normal text-slate-200">
                {video.consejosClave.slice(0, 3).map((tip) => <li key={tip}>{tip}</li>)}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div role="table" aria-label="Series" className="flex flex-col gap-2">
        <div role="row" className={`${columnas} pl-3 pr-2 text-[13px] text-[#8296BB]`}>
          <span role="columnheader">Serie</span>
          <span role="columnheader">Previa</span>
          <span role="columnheader">Kg</span>
          <span role="columnheader">Repes</span>
          <span role="columnheader" className="text-center">Hecha</span>
        </div>
        {seriesData.map((serie) => {
          const previa = sesionPrevia?.series.find((s) => s.serieNumero === serie.serieNumero)
          return (
            <div key={serie.serieNumero} role="row" className={`${columnas} rounded-xl py-1.5 pl-3 pr-2 ${serie.completada ? 'bg-[#5BE3A0]/10' : 'bg-[#13254A]'}`}>
              <span role="cell" className="font-semibold text-white">{serie.serieNumero}</span>
              <span role="cell" className="text-[13px] text-[#8296BB]">
                {previa && typeof previa.kg === 'number' && typeof previa.reps === 'number' ? `${previa.kg} kg × ${previa.reps}` : '—'}
              </span>
              <span role="cell">
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.5}
                  value={serie.kg || ''}
                  onChange={(e) => cambiarSerie(serie.serieNumero, 'kg', parseFloat(e.target.value) || 0)}
                  aria-label={`KG serie ${serie.serieNumero}`}
                  placeholder="0"
                  className={claseInput}
                />
              </span>
              <span role="cell">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={serie.reps || ''}
                  onChange={(e) => cambiarSerie(serie.serieNumero, 'reps', parseInt(e.target.value, 10) || 0)}
                  aria-label={`Repeticiones serie ${serie.serieNumero}`}
                  placeholder="0"
                  className={claseInput}
                />
              </span>
              <span role="cell" className="flex justify-center">
                <button
                  type="button"
                  onClick={() => alternarSerie(serie.serieNumero)}
                  aria-pressed={serie.completada}
                  aria-label={serie.completada ? `Serie ${serie.serieNumero} hecha` : `Marcar serie ${serie.serieNumero} como hecha`}
                  className={`flex size-12 items-center justify-center rounded-xl ${
                    serie.completada ? 'bg-[#5BE3A0] text-[#0B2A1D]' : 'border border-slate-700 text-[#8296BB]'
                  }`}
                >
                  <Check className="size-5" strokeWidth={3} />
                </button>
              </span>
            </div>
          )
        })}
      </div>
      {videoAbierto && video && <ModalVideoTecnica video={video} onClose={() => setVideoAbierto(false)} />}
    </div>
  )
}
