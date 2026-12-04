'use client'

export function TemporizadorCierre({ tiempoRestante, color }: { tiempoRestante: number; color: string }) {
  return (
    <div>
      <p className="text-sm text-slate-400">Cierre automático en {tiempoRestante}s...</p>
      <div className="w-full h-1.5 bg-black/30 rounded-full overflow-hidden mt-1.5">
        <div
          className={`h-full ${color} transition-[width] duration-100 ease-linear rounded-full`}
          style={{ width: `${(tiempoRestante / 3.5) * 100}%` }}
        />
      </div>
    </div>
  )
}
