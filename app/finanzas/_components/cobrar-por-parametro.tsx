"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Alumno } from "@/lib/types";

export function CobrarPorParametro({
  alumnos,
  onSeleccionar,
}: {
  alumnos: Alumno[];
  onSeleccionar: (dni: string) => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const procesadoRef = useRef<string | null>(null);
  const cobrarDni = searchParams.get("cobrar");

  useEffect(() => {
    if (!cobrarDni || procesadoRef.current === cobrarDni) return;
    // Esperamos a que el socio tenga ID numérico del servidor (mientras está en alta optimista tiene UUID).
    const socio = alumnos.find((a) => a.dni === cobrarDni && /^\d+$/.test(a.id));
    if (!socio) return;
    procesadoRef.current = cobrarDni;
    onSeleccionar(cobrarDni);
    router.replace("/finanzas", { scroll: false });
  }, [cobrarDni, alumnos, onSeleccionar, router]);

  return null;
}
