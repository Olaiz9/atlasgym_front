'use client'

import { inicialesDe } from "@/lib/utils";



export function Avatar({ nombre }: { nombre: string }) {
  return (
    <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1E3663] text-sm font-bold text-blue-200">
      {inicialesDe(nombre)}
    </span>
  );
}
