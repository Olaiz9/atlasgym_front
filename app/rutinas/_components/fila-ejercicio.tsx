'use client'

import { useState } from 'react'
import { Ejercicio, RegistroSerie, VideoTecnica } from '@/lib/types'
import { Check } from 'lucide-react'
import { ModalVideoTecnica } from './modal-video-tecnica'
import { Separador } from './separador'
import { metaEjercicio, useVideoEjercicio } from './use-video-ejercicio'

export function FilaEjercicio({
  ejercicio,
  index,
  series,
  activo,
  videos,
  onElegir,
}: {
  ejercicio: Ejercicio
  index: number
  series: RegistroSerie[]
  activo: boolean
  videos: VideoTecnica[]
  onElegir: () => void
}) {
  const video = useVideoEjercicio(ejercicio.nombre, videos)
  const [videoAbierto, setVideoAbierto] = useState(false)
  const hechas = series.filter((s) => s.completada).length
  const completo = series.length > 0 && hechas === series.length

  return (
    <li
      className={`flex items-center gap-1 rounded-[14px] bg-[#162A50] pr-3 lg:border lg:pr-0 ${
        activo ? 'lg:border-2 lg:border-blue-400 lg:bg-[#1E3663]' : 'lg:border-[#22396A] lg:bg-[#0E1B36]'
      }`}
    >
      <button type="button" onClick={onElegir} aria-current={activo ? 'step' : undefined} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 p-3 text-left">
        <span className="w-7 shrink-0 font-display text-2xl font-extrabold text-slate-500">{index + 1}</span>
        <span className="min-w-0 flex-1">
          {ejercicio.tipoSerie === 'BI_SERIE' && <span className="block text-[13px] font-semibold text-amber-400">Bi-serie</span>}
          <span className="block font-semibold text-white">{ejercicio.nombre}</span>
          <span className="block text-[13px] text-slate-400">
            {metaEjercicio(ejercicio)}
            {hechas > 0 && !completo && (
              <>
                <Separador />
                {hechas} de {series.length}
              </>
            )}
          </span>
        </span>
        {completo && <Check className="size-[18px] shrink-0 text-[#5BE3A0]" aria-label="Hecho" />}
      </button>
      {video && (
        <button
          type="button"
          onClick={() => setVideoAbierto(true)}
          aria-label={`Ver técnica de ${ejercicio.nombre}`}
          className="h-11 shrink-0 rounded-[10px] border border-[#2A4677] bg-[#0E1B36] px-3 text-[13px] font-semibold text-slate-300 lg:hidden"
        >
          Técnica
        </button>
      )}
      {videoAbierto && video && <ModalVideoTecnica video={video} onClose={() => setVideoAbierto(false)} />}
    </li>
  )
}
