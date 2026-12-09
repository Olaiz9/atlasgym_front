'use client'

import Link from 'next/link'
import { CONTACTO_ATLAS } from '@/lib/constants'
import { UsuarioSesion } from '@/lib/types'
import { Dumbbell } from 'lucide-react'

// ── Estado cuando el Alumno no tiene Rutina Asignada ─────────────────────────
export function EstadoSinRutina({ usuario }: { usuario: UsuarioSesion }) {
  const nombre = usuario?.nombre ? usuario.nombre.split(' ')[0] : 'Alumno'
  const mensajeWhatsapp = encodeURIComponent(
    `Hola! Soy ${usuario?.nombre || 'alumno'} de ATLAS Gym. Quería consultar con un coach sobre la asignación de mi rutina de entrenamiento.`
  )

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[650px] flex-col items-center justify-center px-5 py-12 text-center">
      <div className="relative mb-6 flex size-20 items-center justify-center rounded-3xl border border-blue-500/20 bg-blue-600/10 text-blue-400 shadow-xl shadow-blue-950/20">
        <Dumbbell className="size-10" />
      </div>

      <span className="mb-2 rounded-full border border-blue-500/30 bg-blue-950/40 px-3.5 py-1 text-xs font-bold text-blue-400">
        Portal del alumno
      </span>

      <h1 className="text-4xl font-black text-white sm:text-5xl">
        Aún no tenés una rutina asignada
      </h1>

      <p className="mt-2 text-sm text-slate-400 max-w-md leading-relaxed">
        Hola, <strong className="text-white">{nombre}</strong>. Tu coach de ATLAS Gym está preparando tu plan personalizado acorde a tus objetivos y nivel.
      </p>

      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
        <a
          href={`${CONTACTO_ATLAS.whatsappUrl}?text=${mensajeWhatsapp}`}
          target="atlas_whatsapp_tab"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-xl bg-emerald-600 hover:bg-emerald-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition-[color,background-color,transform] duration-200 active:scale-95"
        >
          Consultar a mi coach por WhatsApp
        </a>
        <Link
          href="/videoteca"
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 px-6 py-3 text-sm font-bold text-slate-200 transition-colors"
        >
          Explorar videoteca
        </Link>
      </div>
    </div>
  )
}
