'use client'

import { useState } from 'react'

export function CampoKg({ valor, onChange, etiqueta, className }: {
  valor: number
  onChange: (kg: number) => void
  etiqueta: string
  className: string
}) {
  // Conserva entradas intermedias como "12,"; el estado de la serie sigue siendo numérico.
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <input
      type="text"
      inputMode="decimal"
      value={texto ?? (valor ? String(valor) : '')}
      onChange={(e) => {
        const entrada = e.target.value
        if (!/^\d*(?:[.,]\d*)?$/.test(entrada)) return
        const kg = Number(entrada.replace(',', '.'))
        if (entrada !== '.' && entrada !== ',' && !Number.isFinite(kg)) return
        setTexto(entrada)
        onChange(Number.isFinite(kg) ? kg : 0)
      }}
      onBlur={() => setTexto(null)}
      aria-label={etiqueta}
      placeholder="0"
      className={className}
    />
  )
}
