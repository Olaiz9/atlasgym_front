// lib/store.tsx
// Fuente de verdad compartida entre módulos ("El Amortiguador").
//
// Centraliza todo el estado de la aplicación y sincroniza de forma transparente
// con el Backend Spring Boot (/api/*) mediante JWT, revirtiendo mutaciones optimistas
// y notificando al operador si MySQL rechaza una escritura (sin fallos silenciosos).
"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import {
  Alumno,
  Pago,
  UsuarioSesion,
  Rutina,
  VideoTecnica,
  Plan,
  SesionEntrenamiento,
  RegistroAsistencia,
  DatosCobro,
} from "./types";
import {
  ALUMNOS_MOCK,
  PAGOS_MOCK,
  RUTINAS_MOCK,
  VIDEOS_TECNICA_MOCK,
  PLANES_MOCK,
  SESIONES_MOCK,
  ASISTENCIAS_MOCK,
} from "./mock-data";
import { useAvisosManager } from "./use-avisos";
import { generarUsernameAlumno } from "./validators";
import {
  getStoredJwtToken,
  isApiRuntimeEnabled,
  permiteDatosDeEjemplo,
} from "./api-client";

import {
  estaSincronizadoConBackend,
  guardarCacheLocalAsistencias,
  usaCacheLocal,
  ID_VIDEOS_EJEMPLO,
} from "./store-cache-local";
import { useAlumnos } from "./store-alumnos";
import { useAsistencias } from "./store-asistencias";
import { useCatalogos } from "./store-catalogos";
import { usePagos } from "./store-pagos";
import { useSesion } from "./store-sesion";
import type {
  AppDataContextValue,
  ErrorSincronizacion,
} from "./store-tipos";

export type { ErrorSincronizacion, ResultadoAgregarAlumno, ResultadoAgregarPago } from "./store-tipos";

const AppDataContext = createContext<AppDataContextValue | null>(null);

function useGymStore(): AppDataContextValue {
  const [ultimoErrorSync, setUltimoErrorSync] = useState<ErrorSincronizacion | null>(null);
  const ultimaHidratacionFocusRef = useRef<number>(0);
  // Para qué usuario ya llegó la primera carga del servidor (sin copia local, hasta entonces no hay datos)
  const [cargaCompletaDe, setCargaCompletaDe] = useState<string | null>(null);

  const reportarErrorSync = useCallback((mensaje: string) => {
    setUltimoErrorSync({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mensaje,
    });
  }, []);

  const limpiarErrorSync = useCallback(() => {
    setUltimoErrorSync(null);
  }, []);

  const [alumnos, setAlumnos] = useState<Alumno[]>(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const sincronizado = estaSincronizadoConBackend();
      const guardado = localStorage.getItem("atlas_alumnos_v1");
      if (guardado) {
        try {
          const parsed = JSON.parse(guardado);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed.map((a: Alumno) => ({
              ...a,
              usuario: a.usuario || generarUsernameAlumno(a.nombre, a.dni),
            }));
          }
        } catch {}
      }
    }
    return permiteDatosDeEjemplo() ? ALUMNOS_MOCK : [];
  });

  const [pagos, setPagos] = useState<Pago[]>(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const sincronizado = estaSincronizadoConBackend();
      const guardado = localStorage.getItem("atlas_pagos_v1");
      if (guardado) {
        try {
          const parsed = JSON.parse(guardado);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed;
          }
        } catch {}
      }
    }
    return permiteDatosDeEjemplo() ? PAGOS_MOCK : [];
  });

  const [rutinas, setRutinas] = useState<Rutina[]>(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const sincronizado = estaSincronizadoConBackend();
      const guardado = localStorage.getItem("atlas_rutinas_v1");
      if (guardado) {
        try {
          const parsed = JSON.parse(guardado);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed;
          }
        } catch {}
      }
    }
    return permiteDatosDeEjemplo() ? RUTINAS_MOCK : [];
  });

  const [videosTecnica, setVideosTecnica] = useState<VideoTecnica[]>(() => {
    const demo = permiteDatosDeEjemplo();
    // Los videos de ejemplo (YouTube) solo existen en modo demo: un navegador que
    // los guardó en caché antes de este cambio no los vuelve a mostrar.
    const sinEjemplos = (lista: VideoTecnica[]) =>
      demo ? lista : lista.filter((v) => !ID_VIDEOS_EJEMPLO.has(v.id));
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const guardadoV2 = localStorage.getItem("atlas_videos_v2");
      if (guardadoV2) {
        try {
          const parseado = JSON.parse(guardadoV2);
          if (Array.isArray(parseado)) return sinEjemplos(parseado);
        } catch {}
      }
      const guardadoV1 = localStorage.getItem("atlas_videos_v1");
      if (guardadoV1) {
        try {
          const parseado = JSON.parse(guardadoV1) as VideoTecnica[];
          const limpios = sinEjemplos(
            parseado.filter((v) => !v.id.startsWith("cat-") && !v.id.startsWith("ex-"))
          );
          localStorage.setItem("atlas_videos_v2", JSON.stringify(limpios));
          return limpios;
        } catch {}
      }
    }
    return demo ? VIDEOS_TECNICA_MOCK : [];
  });

  const [planes, setPlanes] = useState<Plan[]>(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const sincronizado = estaSincronizadoConBackend();
      const guardado = localStorage.getItem("atlas_planes_v1");
      if (guardado) {
        try {
          const parsed = JSON.parse(guardado);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed;
          }
        } catch {}
      }
    }
    return permiteDatosDeEjemplo() ? PLANES_MOCK : [];
  });

  const [usuarioActual, setUsuarioActual] = useState<UsuarioSesion | null>(() => {
    if (typeof window !== "undefined") {
      const guardado = localStorage.getItem("atlas_sesion_v1");
      if (guardado) {
        // Una sesión guardada sin JWT (restos de modo demo o de un token ya borrado) no vale:
        // sin token el backend rechaza todo y la UI quedaría mostrando datos cacheados.
        if (isApiRuntimeEnabled() && !permiteDatosDeEjemplo() && !getStoredJwtToken()) {
          try {
            localStorage.removeItem("atlas_sesion_v1");
          } catch {}
          return null;
        }
        try {
          return JSON.parse(guardado);
        } catch {}
      }
    }
    return null;
  });

  // Última versión conocida de socios, rutinas y planes, para armar lo que se manda al servidor al
  // editar. No se puede sacar de adentro de setX(prev => ...): React puede correr esa función más
  // tarde, y entonces el PUT no salía (ver lib/store-ediciones-servidor.test.ts).
  const alumnosRef = useRef(alumnos);
  const rutinasRef = useRef(rutinas);
  const planesRef = useRef(planes);
  useEffect(() => {
    alumnosRef.current = alumnos;
  }, [alumnos]);
  useEffect(() => {
    rutinasRef.current = rutinas;
  }, [rutinas]);
  useEffect(() => {
    planesRef.current = planes;
  }, [planes]);

  const [datosCobro, setDatosCobro] = useState<DatosCobro>({ alias: "", titular: "" });

  const [sesionesEntrenamiento, setSesionesEntrenamiento] = useState<SesionEntrenamiento[]>(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const sincronizado = estaSincronizadoConBackend();
      const guardado = localStorage.getItem("atlas_historial_v1");
      if (guardado) {
        try {
          const parsed = JSON.parse(guardado);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed;
          }
        } catch {}
      }
    }
    return permiteDatosDeEjemplo() ? SESIONES_MOCK : [];
  });

  const [asistencias, setAsistencias] = useState<RegistroAsistencia[]>(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      const sincronizado = estaSincronizadoConBackend();
      const guardadoV2 = localStorage.getItem("atlas_asistencias_v2");
      if (guardadoV2) {
        try {
          const parsed = JSON.parse(guardadoV2);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed;
          }
        } catch {}
      }
      const guardadoV1 = localStorage.getItem("atlas_asistencias_v1");
      if (guardadoV1) {
        try {
          const parsed = JSON.parse(guardadoV1);
          if (Array.isArray(parsed) && (parsed.length > 0 || sincronizado)) {
            return parsed;
          }
        } catch {}
      }
    }
    return permiteDatosDeEjemplo() ? ASISTENCIAS_MOCK : [];
  });

  const {
    avisos,
    setAvisos,
    crearAviso,
    marcarAvisoLeido,
    marcarTodosAvisosLeidos,
    eliminarAviso,
    getAvisosParaUsuario,
    getCantidadAvisosNoLeidos,
  } = useAvisosManager(reportarErrorSync);

  const {
    refrescarAsistencias,
    cargarHistorialAsistenciasRango,
    getAlumno,
    getEstadoCuenta,
    getPagosDeAlumno,
    registrarAsistenciaPorDni,
    eliminarAsistencia,
  } = useAsistencias({
    alumnos,
    setAlumnos,
    pagos,
    planes,
    asistencias,
    setAsistencias,
    reportarErrorSync,
  });

  const {
    iniciarSesion,
    cerrarSesion,
    guardarPerfilUsuario,
    actualizarUsuarioActual,
  } = useSesion({
    alumnos,
    setAlumnos,
    setPagos,
    setRutinas,
    setVideosTecnica,
    setPlanes,
    usuarioActual,
    setUsuarioActual,
    setDatosCobro,
    setSesionesEntrenamiento,
    setAsistencias,
    setAvisos,
    setCargaCompletaDe,
    ultimaHidratacionFocusRef,
    refrescarAsistencias,
    reportarErrorSync,
  });

  const datosListos =
    !isApiRuntimeEnabled() || usaCacheLocal() || !usuarioActual || cargaCompletaDe === usuarioActual.id;

  useEffect(() => {
    guardarCacheLocalAsistencias(asistencias);
  }, [asistencias]);

  // Sincronización en tiempo real entre pestañas/ventanas locales (Tótem y Panel en misma PC)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const fusionarNovedadesDesdeOtraPestana = (entrantes: RegistroAsistencia[]) => {
      setAsistencias((prev) => {
        const idsPrevios = new Set(prev.map((a) => a.id));
        const nuevos = entrantes.filter((a) => a?.id && !idsPrevios.has(a.id));
        if (nuevos.length === 0) return prev;
        return [...nuevos, ...prev].sort((a, b) => b.timestamp - a.timestamp);
      });
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel("atlas_asistencias_channel");
        bc.onmessage = (event) => {
          if (event.data?.asistencias && Array.isArray(event.data.asistencias)) {
            if (event.data.tipo === "ELIMINAR_ASISTENCIA") {
              setAsistencias(event.data.asistencias);
            } else {
              fusionarNovedadesDesdeOtraPestana(event.data.asistencias);
            }
          }
        };
      } catch {}
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === "atlas_asistencias_v2" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && (parsed.length > 0 || estaSincronizadoConBackend())) {
            fusionarNovedadesDesdeOtraPestana(parsed);
          }
        } catch {}
      }
    };
    window.addEventListener("storage", onStorage);

    const sincronizarDesdeStorage = () => {
      try {
        const guardadoV2 = localStorage.getItem("atlas_asistencias_v2");
        if (guardadoV2) {
          const parsed = JSON.parse(guardadoV2);
          if (Array.isArray(parsed) && parsed.length > 0) {
            fusionarNovedadesDesdeOtraPestana(parsed);
          }
        }
      } catch {}
    };

    const interval = setInterval(sincronizarDesdeStorage, 1500);
    window.addEventListener("focus", sincronizarDesdeStorage);

    return () => {
      if (bc) bc.close();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sincronizarDesdeStorage);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (usuarioActual) {
        localStorage.setItem("atlas_sesion_v1", JSON.stringify(usuarioActual));
      }
    }
  }, [usuarioActual]);

  const {
    agregarAlumno,
    actualizarAlumno,
    eliminarAlumno,
    asignarCredencialesAlumno,
    blanquearClaveAlumno,
    importarAlumnosMasivo,
    marcarAsistenciaAlumno,
    sincronizarEstadoEnAsistenciasHoy,
  } = useAlumnos({
    alumnos,
    setAlumnos,
    alumnosRef,
    pagos,
    setPagos,
    rutinas,
    setRutinas,
    planes,
    setAsistencias,
    usuarioActual,
    reportarErrorSync,
  });

  const {
    refrescarPagos,
    agregarPago,
    actualizarEstadoPago,
    guardarDatosCobro,
    completarSaldoPago,
    anularPago,
    eliminarPago,
  } = usePagos({
    alumnos,
    setAlumnos,
    pagos,
    setPagos,
    setDatosCobro,
    usuarioActual,
    sincronizarEstadoEnAsistenciasHoy,
    reportarErrorSync,
  });

  const {
    agregarRutina,
    actualizarRutina,
    asignarRutinaAAlumno,
    eliminarRutina,
    getRutinaDeAlumno,
    agregarVideoTecnica,
    eliminarVideoTecnica,
    agregarPlan,
    actualizarPlan,
    eliminarPlan,
    guardarSesion,
    getUltimaSesion,
  } = useCatalogos({
    alumnos,
    setAlumnos,
    rutinas,
    setRutinas,
    rutinasRef,
    videosTecnica,
    setVideosTecnica,
    planes,
    setPlanes,
    planesRef,
    sesionesEntrenamiento,
    setSesionesEntrenamiento,
    reportarErrorSync,
  });

  const value = useMemo<AppDataContextValue>(
    () => ({
      alumnos,
      pagos,
      rutinas,
      videosTecnica,
      planes,
      usuarioActual,
      ultimoErrorSync,
      datosListos,
      limpiarErrorSync,
      actualizarUsuarioActual,
      guardarPerfilUsuario,
      iniciarSesion,
      cerrarSesion,
      agregarAlumno,
      actualizarAlumno,
      eliminarAlumno,
      asignarCredencialesAlumno,
      blanquearClaveAlumno,
      importarAlumnosMasivo,
      marcarAsistenciaAlumno,
      agregarPago,
      refrescarPagos,
      actualizarEstadoPago,
      completarSaldoPago,
      datosCobro,
      guardarDatosCobro,
      anularPago,
      eliminarPago,
      agregarRutina,
      actualizarRutina,
      asignarRutinaAAlumno,
      eliminarRutina,
      getRutinaDeAlumno,
      agregarVideoTecnica,
      eliminarVideoTecnica,
      agregarPlan,
      actualizarPlan,
      eliminarPlan,
      avisos,
      crearAviso,
      marcarAvisoLeido,
      marcarTodosAvisosLeidos,
      eliminarAviso,
      getAvisosParaUsuario,
      getCantidadAvisosNoLeidos,
      getAlumno,
      getEstadoCuenta,
      getPagosDeAlumno,
      sesionesEntrenamiento,
      guardarSesion,
      getUltimaSesion,
      asistencias,
      refrescarAsistencias,
      cargarHistorialAsistenciasRango,
      registrarAsistenciaPorDni,
      eliminarAsistencia,
    }),
    [
      alumnos,
      pagos,
      rutinas,
      videosTecnica,
      planes,
      avisos,
      crearAviso,
      marcarAvisoLeido,
      marcarTodosAvisosLeidos,
      eliminarAviso,
      getAvisosParaUsuario,
      getCantidadAvisosNoLeidos,
      usuarioActual,
      ultimoErrorSync,
      datosListos,
      limpiarErrorSync,
      actualizarUsuarioActual,
      guardarPerfilUsuario,
      iniciarSesion,
      cerrarSesion,
      agregarAlumno,
      actualizarAlumno,
      eliminarAlumno,
      asignarCredencialesAlumno,
      blanquearClaveAlumno,
      importarAlumnosMasivo,
      marcarAsistenciaAlumno,
      agregarPago,
      refrescarPagos,
      actualizarEstadoPago,
      completarSaldoPago,
      datosCobro,
      guardarDatosCobro,
      anularPago,
      eliminarPago,
      agregarRutina,
      actualizarRutina,
      asignarRutinaAAlumno,
      eliminarRutina,
      getRutinaDeAlumno,
      agregarVideoTecnica,
      eliminarVideoTecnica,
      agregarPlan,
      actualizarPlan,
      eliminarPlan,
      getAlumno,
      getEstadoCuenta,
      getPagosDeAlumno,
      sesionesEntrenamiento,
      guardarSesion,
      getUltimaSesion,
      asistencias,
      refrescarAsistencias,
      cargarHistorialAsistenciasRango,
      registrarAsistenciaPorDni,
      eliminarAsistencia,
    ]
  );

  return value;
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const store = useGymStore();
  return <AppDataContext.Provider value={store}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData debe usarse dentro de un <AppDataProvider>");
  }
  return ctx;
}
