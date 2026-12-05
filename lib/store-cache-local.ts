// lib/store-cache-local.ts
// Copias locales en el navegador, marcas de sincronización y mensajes de error del store (lib/store.tsx).
import { RegistroAsistencia, UsuarioSesion } from "./types";
import { VIDEOS_TECNICA_MOCK } from "./mock-data";
import { fechaLocalHoy } from "./date-utils";
import { recortarAsistenciasParaCacheLocal } from "./asistencia-utils";
import { esErrorDeRed, getStoredTotemSecret, isApiRuntimeEnabled, permiteDatosDeEjemplo } from "./api-client";

export const BACKEND_SYNCED_KEY = "atlas_backend_synced_v1";

/** Datos personales/contables cacheados en el navegador que se borran al cerrar sesión. */
export const CLAVES_CACHE_SESION = [
  "atlas_sesion_v1",
  "atlas_alumnos_v1",
  "atlas_pagos_v1",
  "atlas_rutinas_v1",
  "atlas_historial_v1",
  "atlas_asistencias_v1",
  "atlas_asistencias_v2",
  "atlas_avisos_v2",
  // Claves de versiones anteriores que ya nadie lee (pueden contener datos de demo o claves).
  "atlas_credenciales_alumnos_v1",
  "atlas_sesion",
  "atlas_avisos_v1",
];

export function estaSincronizadoConBackend(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(BACKEND_SYNCED_KEY) === "1";
  } catch {
    return false;
  }
}

export function marcarSincronizadoConBackend(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BACKEND_SYNCED_KEY, "1");
  } catch {}
}

export function guardarCacheLocalAsistencias(lista: RegistroAsistencia[]): void {
  if (typeof window === "undefined" || !usaCacheLocal()) return;
  const hoy = fechaLocalHoy();
  const recortada = recortarAsistenciasParaCacheLocal(lista, hoy, 7, 500);
  try {
    localStorage.setItem("atlas_asistencias_v2", JSON.stringify(recortada));
  } catch {
    try {
      const soloHoy = recortarAsistenciasParaCacheLocal(lista, hoy, 0, 150);
      localStorage.setItem("atlas_asistencias_v2", JSON.stringify(soloHoy));
    } catch {}
  }
}

/**
 * Versiones anteriores guardaban en el navegador del titular las claves de los socios
 * ("atlas_credenciales_alumnos_v1", con un hash debil que se revierte por fuerza bruta).
 * Ya no se guardan: las claves solo viven (hasheadas con BCrypt) en el servidor.
 * Esta funcion borra lo que haya quedado en dispositivos que usaron esas versiones.
 */
export const CLAVE_LEGADA_CREDENCIALES = "atlas_credenciales_alumnos_v1";
/**
 * Copia local de socios, pagos, rutinas, etc. en el navegador: SOLO en modo demo o tests.
 * Con el servidor real, los datos viven en memoria y siempre vienen del servidor: dos titulares con
 * el celular abierto no trabajan sobre una copia vieja, y el padrón (con DNIs) no queda guardado
 * en el teléfono.
 */
export function usaCacheLocal(): boolean {
  return !isApiRuntimeEnabled() || permiteDatosDeEjemplo();
}

/** Copias locales que dejaron versiones anteriores (con el servidor real ya no se leen). */
export const CLAVES_COPIA_LOCAL_DATOS = [
  "atlas_alumnos_v1",
  "atlas_pagos_v1",
  "atlas_rutinas_v1",
  "atlas_planes_v1",
  "atlas_historial_v1",
  "atlas_videos_v1",
  "atlas_videos_v2",
  "atlas_asistencias_v1",
];

export function borrarCopiasLocalesDeDatos(): void {
  if (typeof window === "undefined" || usaCacheLocal()) return;
  const claves = [...CLAVES_COPIA_LOCAL_DATOS];
  // La tablet del tótem sí necesita sus ingresos recientes para funcionar sin internet
  if (!getStoredTotemSecret()) claves.push("atlas_asistencias_v2");
  for (const clave of claves) {
    try {
      localStorage.removeItem(clave);
    } catch {}
  }
}

/** Cada cuánto se vuelven a pedir socios, pagos e ingresos de hoy con la app abierta. */
export const INTERVALO_REFRESCO_DATOS_MS = 60_000;

export function borrarCredencialesLegadas(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CLAVE_LEGADA_CREDENCIALES);
  } catch {}
}

/** 409 del servidor porque otro titular guardó la misma ficha antes. */
export function esConflictoDeVersion(err: unknown): boolean {
  return (
    (err as { status?: number } | null)?.status === 409 &&
    err instanceof Error &&
    err.message.startsWith("Otro titular")
  );
}

export function formatearMensajeErrorSync(accion: string, err: unknown): string {
  const detalle = err instanceof Error ? err.message : "Error de conexión";
  if (detalle.includes("HTTP 401")) {
    return `No se pudo ${accion}: tu sesión expiró. Por favor cerrá sesión e ingresá nuevamente.`;
  }
  if (esErrorDeRed(err)) {
    return `No se pudo ${accion}: sin conexión con el servidor central. Verificá la red e intentá nuevamente.`;
  }
  return `No se pudo ${accion}: ${detalle}`;
}

export const USUARIO_ADMIN_DEFAULT: UsuarioSesion = {
  id: "u1",
  nombre: "Julián Pérez",
  email: "admin@atlasgym.com",
  rol: "ADMIN",
};

/** IDs de los videos de ejemplo de mock-data (YouTube); fuera del modo demo no se muestran. */
export const ID_VIDEOS_EJEMPLO = new Set(VIDEOS_TECNICA_MOCK.map((v) => v.id));
