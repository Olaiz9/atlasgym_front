'use client'

import { type SemanaAlumno } from '@/lib/asistencia-utils';



export function TuSemana({ semana, entrenosMes, ultimaVisita }: { semana: SemanaAlumno; entrenosMes: number; ultimaVisita?: string | null }) {
  const resumen =
    semana.limite == null
      ? `Viniste ${semana.diasAsistidos} ${semana.diasAsistidos === 1 ? 'día' : 'días'} esta semana. Tu plan es libre.`
      : semana.excedido
      ? `Viniste ${semana.diasAsistidos} días y tu plan es de ${semana.limite}. Hablalo en el mostrador para cambiar de plan.`
      : semana.restantes === 0
      ? `Ya usaste los ${semana.limite} días de tu plan esta semana. El lunes se renuevan.`
      : `Te ${semana.restantes === 1 ? 'queda 1 día' : `quedan ${semana.restantes} días`} de tu plan esta semana.`

  return (
    <section aria-labelledby="titulo-tu-semana" className="rounded-2xl bg-[#162A50] p-4 md:rounded-[20px] md:border md:border-[#22396A] md:px-7 md:py-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-tu-semana" className="text-[17px] font-bold text-white md:text-lg md:font-semibold">Tu semana</h2>
        {semana.limite != null && (
          <span className={`font-display text-[26px] font-extrabold ${semana.excedido ? 'text-amber-400' : 'text-white'}`}>
            {semana.diasAsistidos} <span className="text-lg text-slate-500">/ {semana.limite}</span>
          </span>
        )}
      </div>
      <ol aria-label="Días de esta semana" className="mt-3 grid grid-cols-7 gap-1.5 text-center text-xs text-slate-500 md:mt-4 md:gap-2 md:text-[13px]">
        {semana.dias.map((d) => (
          <li key={d.fecha}>
            <span
              className={`mb-1 block h-[38px] rounded-lg md:mb-1.5 md:h-9 ${
                d.fue ? 'bg-blue-600' : d.futuro ? 'border border-dashed border-slate-700' : 'bg-[#1E3663]'
              } ${d.esHoy ? 'outline outline-2 outline-offset-2 outline-blue-400' : ''}`}
            />
            {d.esHoy ? <strong className="text-slate-100">Hoy</strong> : d.letra}
            <span className="sr-only">: {d.fue ? 'viniste' : d.futuro ? 'todavía no llegó' : 'no viniste'}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-slate-400">
        {resumen} <span className="hidden md:inline">Este mes llevás {entrenosMes} {entrenosMes === 1 ? 'entrenamiento' : 'entrenamientos'}.</span>
      </p>
      {ultimaVisita && <p className="mt-1 hidden text-[13px] text-slate-500 md:block">Última visita: {ultimaVisita}</p>}
    </section>
  )
}
