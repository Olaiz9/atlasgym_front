'use client'

import { NotificacionesDropdown } from '@/components/notificaciones-dropdown';
import { BotonPerfilMovil } from '@/components/modal-perfil';
import { capitalizar } from './capitalizar';


export function HeaderStatusSection({
  cantNoLeidos,
  fechaHoy,
  ubicacion,
}: {
  cantNoLeidos?: number
  fechaHoy: Date | null
  ubicacion: string
}) {
  return (
    <div className="ml-auto flex items-center gap-1 sm:gap-6">
      <NotificacionesDropdown />
      <BotonPerfilMovil />
      <div className="hidden h-8 w-px bg-slate-800 sm:block" />
      <p className="hidden text-right text-sm font-semibold sm:block text-slate-200">
        {fechaHoy
          ? capitalizar(
              fechaHoy.toLocaleDateString('es-AR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                timeZone: 'America/Argentina/Buenos_Aires',
              })
            )
          : 'Cargando fecha...'}
        <br />
        <span className="text-xs font-medium text-slate-500">{ubicacion}</span>
      </p>
    </div>
  )
}
