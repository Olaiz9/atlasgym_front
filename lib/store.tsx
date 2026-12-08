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
import { fechaLocalHoy, restarDiasFechaLocal } from "./date-utils";
import { normalizarDni } from "./asistencia-utils";
import { generarUsernameAlumno } from "./validators";
import {
  apiActualizarPerfil,
  apiGetConfiguracionCobro,
  apiGetAlumnos,
  apiGetAsistencias,
  apiGetAvisosAdmin,
  apiGetHistorialSesiones,
  apiGetMisAvisos,
  apiGetPagos,
  apiGetPlanes,
  apiGetRutinaDeAlumno,
  apiGetRutinas,
  apiGetVideoteca,
  apiLogin,
  esErrorDeRed,
  esFallbackOfflineDemoPermitido,
  EVENTO_SESION_EXPIRADA,
  getStoredJwtToken,
  isApiRuntimeEnabled,
  permiteDatosDeEjemplo,
  setStoredJwtToken,
} from "./api-client";
import {
  mapAlumnoDtoToFront,
  mapAsistenciaDtoToFront,
  mapAvisoDtoToFront,
  mapLoginResponseToUsuarioSesion,
  mapPagoDtoToFront,
  mapPlanDtoToFront,
  mapRutinaDtoToFront,
  mapSesionDtoToFront,
  mapVideoDtoToFront,
  parseNumericId,
} from "./api-mappers";

import {
  CLAVES_CACHE_SESION,
  estaSincronizadoConBackend,
  marcarSincronizadoConBackend,
  guardarCacheLocalAsistencias,
  usaCacheLocal,
  borrarCopiasLocalesDeDatos,
  INTERVALO_REFRESCO_DATOS_MS,
  borrarCredencialesLegadas,
  USUARIO_ADMIN_DEFAULT,
  ID_VIDEOS_EJEMPLO,
} from "./store-cache-local";
import { useAlumnos } from "./store-alumnos";
import { useAsistencias } from "./store-asistencias";
import { useCatalogos } from "./store-catalogos";
import { usePagos } from "./store-pagos";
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

  // ── Hidratación y Sincronización con el Backend Spring Boot ───────────────
  const hidratarDesdeBackend = useCallback(
    async (sesionActiva: UsuarioSesion | null) => {
      if (!isApiRuntimeEnabled()) return;

      try {
        // Todo pide sesión en el back (planes y videoteca también): sin JWT no se consulta nada.
        const token = getStoredJwtToken();
        const usuarioEfectivo = sesionActiva;

        if (!token || !usuarioEfectivo) return;

        // 1. Catálogos (Planes y Videoteca)
        const [planesDto, videosDto] = await Promise.all([
          apiGetPlanes().catch(() => null),
          apiGetVideoteca().catch(() => null),
        ]);

        if (Array.isArray(planesDto)) {
          marcarSincronizadoConBackend();
          if (planesDto.length > 0 || estaSincronizadoConBackend()) {
            setPlanes(planesDto.map(mapPlanDtoToFront));
          }
        }

        // La videoteca real es la del backend; no se le suman videos de ejemplo.
        if (Array.isArray(videosDto)) {
          setVideosTecnica(videosDto.map(mapVideoDtoToFront));
        }

        // Datos de cobro vigentes (alias editable por los titulares)
        apiGetConfiguracionCobro()
          .then((cfg) =>
            setDatosCobro({
              alias: cfg?.alias || "",
              titular: cfg?.titular || "",
              actualizadoPor: cfg?.actualizadoPor || undefined,
              actualizadoEn: cfg?.actualizadoEn || undefined,
            })
          )
          .catch(() => {});

        // 3. Cargar colecciones protegidas desde MySQL (ventana inicial acotada a últimos 30 días en asistencias)
        const hoyHydrate = fechaLocalHoy();
        const desde30Dias = restarDiasFechaLocal(hoyHydrate, 30);
        const [alumnosDto, pagosDto, asistenciasDto] = await Promise.all([
          apiGetAlumnos().catch(() => null),
          apiGetPagos().catch(() => null),
          apiGetAsistencias({ desde: desde30Dias, hasta: hoyHydrate }).catch(() => null),
        ]);

        if (
          Array.isArray(alumnosDto) ||
          Array.isArray(pagosDto) ||
          Array.isArray(asistenciasDto)
        ) {
          marcarSincronizadoConBackend();
        }

        if (Array.isArray(alumnosDto)) {
          setAlumnos(alumnosDto.map(mapAlumnoDtoToFront));
        }

        if (Array.isArray(pagosDto)) {
          setPagos(pagosDto.map(mapPagoDtoToFront));
        }

        if (Array.isArray(asistenciasDto)) {
          setAsistencias(asistenciasDto.map(mapAsistenciaDtoToFront));
        }

        if (usuarioEfectivo.rol === "ADMIN") {
          const [rutinasDto, avisosDto] = await Promise.all([
            apiGetRutinas().catch(() => null),
            apiGetAvisosAdmin().catch(() => null),
          ]);
          if (Array.isArray(rutinasDto)) {
            setRutinas(rutinasDto.map(mapRutinaDtoToFront));
          }
          if (Array.isArray(avisosDto)) {
            setAvisos(avisosDto.map((a) => mapAvisoDtoToFront(a, usuarioEfectivo?.id)));
          }
        } else {
          const numAlumnoId = parseNumericId(usuarioEfectivo.alumnoId);
          const [miRutinaDto, misAvisosDto, misSesionesDto] = await Promise.all([
            numAlumnoId != null ? apiGetRutinaDeAlumno(numAlumnoId).catch(() => null) : Promise.resolve(null),
            apiGetMisAvisos().catch(() => null),
            numAlumnoId != null ? apiGetHistorialSesiones(numAlumnoId).catch(() => null) : Promise.resolve(null),
          ]);

          if (miRutinaDto) {
            const mapeada = mapRutinaDtoToFront(miRutinaDto);
            setRutinas((prev) => {
              const resto = prev.filter((r) => r.id !== mapeada.id);
              return [mapeada, ...resto];
            });
          }

          if (Array.isArray(misAvisosDto)) {
            setAvisos(misAvisosDto.map((a) => mapAvisoDtoToFront(a, usuarioEfectivo?.id)));
          }

          if (Array.isArray(misSesionesDto)) {
            setSesionesEntrenamiento(misSesionesDto.map(mapSesionDtoToFront));
          }
        }
      } catch {
      } finally {
        if (sesionActiva) setCargaCompletaDe(sesionActiva.id);
      }
    },
    [setAvisos]
  );

  // Con la app abierta, cada minuto se vuelven a pedir socios, pagos e ingresos de hoy: lo que cobró
  // o editó el otro titular aparece solo, sin tener que salir y volver a entrar.
  useEffect(() => {
    if (!isApiRuntimeEnabled() || usuarioActual?.rol !== "ADMIN") return;
    const refrescar = async () => {
      if (document.visibilityState !== "visible" || !getStoredJwtToken()) return;
      const [alumnosDto, pagosDto] = await Promise.all([
        apiGetAlumnos().catch(() => null),
        apiGetPagos().catch(() => null),
      ]);
      if (Array.isArray(alumnosDto)) setAlumnos(alumnosDto.map(mapAlumnoDtoToFront));
      if (Array.isArray(pagosDto)) setPagos(pagosDto.map(mapPagoDtoToFront));
      refrescarAsistencias();
    };
    const intervalo = setInterval(refrescar, INTERVALO_REFRESCO_DATOS_MS);
    return () => clearInterval(intervalo);
  }, [usuarioActual?.rol, refrescarAsistencias]);

  const datosListos =
    !isApiRuntimeEnabled() || usaCacheLocal() || !usuarioActual || cargaCompletaDe === usuarioActual.id;

  useEffect(() => {
    if (!isApiRuntimeEnabled()) return;
    hidratarDesdeBackend(usuarioActual);
  }, [usuarioActual?.id, usuarioActual?.rol, hidratarDesdeBackend]);

  // Re-hidratar automáticamente al volver el foco a la pestaña/dispositivo (sincronización entre los 2 dueños)
  useEffect(() => {
    if (!isApiRuntimeEnabled() || typeof window === "undefined") return;
    const alRecuperarFoco = () => {
      const ahora = Date.now();
      if (ahora - ultimaHidratacionFocusRef.current < 8000) return;
      ultimaHidratacionFocusRef.current = ahora;
      if (usuarioActual && getStoredJwtToken()) {
        hidratarDesdeBackend(usuarioActual);
      }
    };
    window.addEventListener("focus", alRecuperarFoco);
    const onVisibilidad = () => {
      if (document.visibilityState === "visible") alRecuperarFoco();
    };
    document.addEventListener("visibilitychange", onVisibilidad);
    return () => {
      window.removeEventListener("focus", alRecuperarFoco);
      document.removeEventListener("visibilitychange", onVisibilidad);
    };
  }, [usuarioActual, hidratarDesdeBackend]);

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

  const iniciarSesion = useCallback(
    async (
      arg1?: "ADMIN" | "ALUMNO" | string,
      arg2?: string,
      arg3?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      let emailEfectivo = "";
      let passwordEfectivo = "";
      let rolFiltro: "ADMIN" | "ALUMNO" | undefined = undefined;

      if (arg3 !== undefined) {
        rolFiltro = arg1 as "ADMIN" | "ALUMNO";
        emailEfectivo =
          arg2 !== undefined && arg2.trim()
            ? arg2.trim()
            : rolFiltro === "ADMIN"
            ? "admin@atlasgym.com"
            : "lucia.fernandez@mail.com";
        passwordEfectivo =
          arg3 !== undefined ? arg3 : rolFiltro === "ADMIN" ? "admin123" : "alumno123";
      } else if (arg2 !== undefined) {
        emailEfectivo = (arg1 || "").trim();
        passwordEfectivo = arg2;
      } else if (arg1 === "ADMIN" || arg1 === "ALUMNO") {
        rolFiltro = arg1;
        emailEfectivo = rolFiltro === "ADMIN" ? "admin@atlasgym.com" : "lucia.fernandez@mail.com";
        passwordEfectivo = rolFiltro === "ADMIN" ? "admin123" : "alumno123";
      }

      if (!emailEfectivo) {
        return { ok: false, error: "Por favor ingresá tu usuario, email o DNI." };
      }
      if (!passwordEfectivo) {
        return { ok: false, error: "Por favor ingresá tu contraseña." };
      }

      if (isApiRuntimeEnabled()) {
        try {
          const res = await apiLogin(emailEfectivo, passwordEfectivo);
          if (rolFiltro && res.rol && res.rol !== rolFiltro) {
            return {
              ok: false,
              error:
                rolFiltro === "ADMIN"
                  ? "Esta cuenta no posee permisos de Administrador."
                  : "Esta cuenta pertenece a un Administrador.",
            };
          }
          if (res.token) {
            setStoredJwtToken(res.token);
          }
          marcarSincronizadoConBackend();
          const sesionReal = mapLoginResponseToUsuarioSesion(res);
          setUsuarioActual(sesionReal);
          if (typeof window !== "undefined") {
            localStorage.setItem("atlas_sesion_v1", JSON.stringify(sesionReal));
          }
          hidratarDesdeBackend(sesionReal);
          return { ok: true };
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "";
          if (!esErrorDeRed(err)) {
            return {
              ok: false,
              error: msg || "Usuario o contraseña incorrectos.",
            };
          }
          if (
            !esFallbackOfflineDemoPermitido({
              yaSincronizadoConBackend: estaSincronizadoConBackend(),
              apiRuntimeActivo: true,
            })
          ) {
            return {
              ok: false,
              error:
                "No se pudo conectar con el servidor central del gimnasio. Verificá tu conexión de red e intentá nuevamente.",
            };
          }
          // Solo en desarrollo local sin backend previo se permite modo demo offline
        }
      }

      // Fallback offline / tests
      const idLimpio = emailEfectivo.toLowerCase();
      const dniBuscado = normalizarDni(emailEfectivo);
      const coincideAdmin =
        idLimpio === "admin@atlasgym.com" ||
        idLimpio === "admin" ||
        rolFiltro === "ADMIN";

      if (coincideAdmin && (!rolFiltro || rolFiltro === "ADMIN")) {
        if (passwordEfectivo !== "admin123") {
          return { ok: false, error: "Contraseña incorrecta para Administrador." };
        }
        const nuevoUsuario = USUARIO_ADMIN_DEFAULT;
        setUsuarioActual(nuevoUsuario);
        if (typeof window !== "undefined") {
          localStorage.setItem("atlas_sesion_v1", JSON.stringify(nuevoUsuario));
        }
        return { ok: true };
      }

      // Modo demo sin servidor: el socio entra con su DNI (o la clave de demo "alumno123").
      // Nunca se consultan claves guardadas en el navegador.
      const alumnoPorUsuarioODni = alumnos.find(
        (a) =>
          a.usuario?.toLowerCase() === idLimpio ||
          (dniBuscado.length >= 7 && a.dni && normalizarDni(a.dni) === dniBuscado) ||
          a.email?.toLowerCase() === idLimpio
      );
      const alumno = emailEfectivo
        ? alumnoPorUsuarioODni
        : alumnos.find((a) => a.activo);

      if (emailEfectivo && !alumno) {
        return { ok: false, error: "No encontramos un usuario o socio con esas credenciales." };
      }

      const dniAlumno = alumno?.dni ? normalizarDni(alumno.dni) : "";
      if (
        passwordEfectivo !== "alumno123" &&
        (!dniAlumno || passwordEfectivo !== dniAlumno)
      ) {
        return { ok: false, error: "Usuario o contraseña incorrectos." };
      }
      const nuevoUsuario: UsuarioSesion = {
        id: alumno ? `u_alumno_${alumno.id}` : "u_alumno_1",
        nombre: alumno ? alumno.nombre : emailEfectivo.split("@")[0] || "Alumno Atlas",
        email: alumno?.usuario || alumno?.email || emailEfectivo || "lucia123",
        rol: "ALUMNO",
        alumnoId: alumno?.id,
      };

      setUsuarioActual(nuevoUsuario);
      if (typeof window !== "undefined") {
        localStorage.setItem("atlas_sesion_v1", JSON.stringify(nuevoUsuario));
      }
      return { ok: true };
    },
    [alumnos, hidratarDesdeBackend]
  );

  const cerrarSesion = useCallback(() => {
    setUsuarioActual(null);
    setStoredJwtToken(null);
    // No dejar en el dispositivo (ni en memoria) el padrón, la caja o el historial del usuario
    // anterior: el próximo que inicie sesión ve solo lo que el backend le devuelva a él.
    setAlumnos([]);
    setPagos([]);
    setRutinas([]);
    setSesionesEntrenamiento([]);
    setAsistencias([]);
    setAvisos([]);
    if (typeof window !== "undefined") {
      for (const clave of CLAVES_CACHE_SESION) {
        try {
          localStorage.removeItem(clave);
        } catch {}
      }
    }
  }, [setAvisos]);

  // Al abrir la app, borrar claves de socios que versiones anteriores dejaron en este navegador.
  useEffect(() => {
    borrarCredencialesLegadas();
    borrarCopiasLocalesDeDatos();
  }, []);

  // JWT vencido o inválido (401 desde apiFetch) -> cerrar sesión y volver al login.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const alExpirar = () => cerrarSesion();
    window.addEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
  }, [cerrarSesion]);

  const guardarPerfilUsuario = useCallback(
    async (
      cambios: Partial<UsuarioSesion> & { password?: string; passwordActual?: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!usuarioActual) {
        return { ok: false, error: "No hay sesión activa." };
      }

      if (isApiRuntimeEnabled() && getStoredJwtToken()) {
        const payload: Record<string, string | undefined> = {};
        if (cambios.password) payload.password = cambios.password;
        if (cambios.passwordActual) payload.passwordActual = cambios.passwordActual;
        if (cambios.celular !== undefined) payload.celular = cambios.celular;
        if (cambios.fotoUrl !== undefined) payload.fotoUrl = cambios.fotoUrl;

        if (Object.keys(payload).length > 0) {
          try {
            await apiActualizarPerfil(payload);
          } catch (err: unknown) {
            if (!esErrorDeRed(err)) {
              const msg = err instanceof Error ? err.message : "No se pudo actualizar el perfil.";
              return { ok: false, error: msg };
            }
            return {
              ok: false,
              error: "Sin conexión con el servidor central. Intentá nuevamente en unos segundos.",
            };
          }
        }
      }

      const { password, passwordActual: _ignorado, ...cambiosSesion } = cambios;
      setUsuarioActual((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          ...cambiosSesion,
          ...(password ? { requiereCambioPassword: false } : {}),
        };
      });

      if (cambios.celular !== undefined && usuarioActual.alumnoId) {
        const alumnoIdTarget = usuarioActual.alumnoId;
        setAlumnos((lista) =>
          lista.map((a) => (a.id === alumnoIdTarget ? { ...a, celular: cambios.celular } : a))
        );
      }

      return { ok: true };
    },
    [usuarioActual]
  );

  const actualizarUsuarioActual = useCallback(
    (cambios: Partial<UsuarioSesion> & { password?: string; passwordActual?: string }) => {
      guardarPerfilUsuario(cambios).then((res) => {
        if (!res.ok && res.error) {
          reportarErrorSync(res.error);
        }
      });
    },
    [guardarPerfilUsuario, reportarErrorSync]
  );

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
