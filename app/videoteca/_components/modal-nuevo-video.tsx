'use client'

import { useState } from 'react';
import { VideoTecnica } from '@/lib/types';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';



export function ModalNuevoVideo({
  onCerrar,
  onGuardar,
}: {
  onCerrar: () => void
  onGuardar: (video: Omit<VideoTecnica, 'id'>) => void
}) {
  const [titulo, setTitulo] = useState('')
  const [grupoMuscular, setGrupoMuscular] = useState<VideoTecnica['grupoMuscular']>('Pecho')
  const [duracion, setDuracion] = useState('01:30')
  const [nivel, setNivel] = useState('Técnica estricta')
  const [videoUrl, setVideoUrl] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [tipsTexto, setTipsTexto] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!titulo.trim() || !videoUrl.trim()) return

    const consejosClave = tipsTexto
      .split('\n')
      .map((t) => t.trim())
      .filter((t) => t.length > 0)

    onGuardar({
      titulo: titulo.trim(),
      grupoMuscular,
      duracion: duracion.trim() || '01:30',
      nivel: nivel.trim() || 'Técnica estricta',
      videoUrl: videoUrl.trim(),
      descripcion: descripcion.trim(),
      consejosClave: consejosClave.length > 0 ? consejosClave : undefined,
    })
  }

  return (
    <dialog
      open
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar()
      }}
      className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-none bg-slate-950/80 p-4 backdrop-blur-sm backdrop:bg-transparent transition-opacity duration-200"
      aria-labelledby="modal-video-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-7 text-slate-100 shadow-2xl animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 id="modal-video-title" className="text-4xl font-black text-white">
              Nuevo Video de Técnica
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Cargá un tutorial de YouTube o video para la videoteca de tus alumnos.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-300">
            Nombre del Ejercicio / Video
            <input
              required
              placeholder="Ej: Peso Muerto Rumano con Mancuernas"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="h-11 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-300">
              Grupo muscular
              <select
                value={grupoMuscular}
                onChange={(e) => setGrupoMuscular(e.target.value as any)}
                className="h-11 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-sm text-white outline-none focus:border-blue-500"
              >
                <option value="Pecho">Pecho</option>
                <option value="Espalda">Espalda</option>
                <option value="Piernas">Piernas</option>
                <option value="Glúteos">Glúteos</option>
                <option value="Hombros">Hombros</option>
                <option value="Brazos">Brazos</option>
                <option value="Core">Core</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-300">
              Duración aproximada
              <input
                placeholder="Ej: 01:45"
                value={duracion}
                onChange={(e) => setDuracion(e.target.value)}
                className="h-11 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm text-white outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-300">
            Enlace del video (YouTube o embed)
            <input
              required
              placeholder="https://www.youtube.com/watch?v=..."
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="h-11 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm text-white outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-300">
            Descripción o enfoque biomecánico
            <textarea
              rows={2}
              placeholder="Explicación breve de la postura y músculos objetivo..."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-800/80 p-3 text-sm text-white outline-none focus:border-blue-500 resize-none"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-300">
            Tips clave de ejecución (uno por línea)
            <textarea
              rows={3}
              placeholder="Empujar el suelo con los talones&#10;Mantener la espalda neutra&#10;No hiperextender el cuello"
              value={tipsTexto}
              onChange={(e) => setTipsTexto(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-800/80 p-3 text-sm text-white outline-none focus:border-blue-500 resize-none text-xs"
            />
          </label>

          <div className="mt-4 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onCerrar}
              className="h-11 rounded-xl border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="h-11 rounded-xl bg-blue-600 px-6 font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-[color,background-color,border-color,opacity,transform,translate,scale,rotate] duration-200"
            >
              Guardar video
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  )
}
