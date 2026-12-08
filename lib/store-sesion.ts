// lib/store-sesion.ts
// Acciones y efectos del store (lib/store.tsx) sobre sesión, perfil e hidratación desde el backend.
// Los estados viven en store.tsx; este hook recibe los que usa y devuelve las acciones.
import { useCallback, useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import {
  Alumno,
  Aviso,
  DatosCobro,
  Pago,
  Plan,
  RegistroAsistencia,
  Rutina,
  SesionEntrenamiento,
  UsuarioSesion,
  VideoTecnica,
} from "./types";
import { fechaLocalHoy, restarDiasFechaLocal } from "./date-utils";
import { normalizarDni } from "./asistencia-utils";
import { CLAVE_ADMIN_DEFAULT, CLAVE_ALUMNO_DEFAULT } from "./auth-utils";
import {
  apiActualizarPerfil,
  apiGetAlumnos,
  apiGetAsistencias,
  apiGetAvisosAdmin,
  apiGetConfiguracionCobro,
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
  borrarCopiasLocalesDeDatos,
  borrarCredencialesLegadas,
  CLAVES_CACHE_SESION,
  estaSincronizadoConBackend,
  INTERVALO_REFRESCO_DATOS_MS,
  marcarSincronizadoConBackend,
  USUARIO_ADMIN_DEFAULT,
} from "./store-cache-local";

type Setter<T> = Dispatch<SetStateAction<T>>;

export interface EstadoSesion {
  alumnos: Alumno[];
  setAlumnos: Setter<Alumno[]>;
  setPagos: Setter<Pago[]>;
  setRutinas: Setter<Rutina[]>;
  setVideosTecnica: Setter<VideoTecnica[]>;
  setPlanes: Setter<Plan[]>;
  usuarioActual: UsuarioSesion | null;
  setUsuarioActual: Setter<UsuarioSesion | null>;
  setDatosCobro: Setter<DatosCobro>;
  setSesionesEntrenamiento: Setter<SesionEntrenamiento[]>;
  setAsistencias: Setter<RegistroAsistencia[]>;
  setAvisos: Setter<Aviso[]>;
  setCargaCompletaDe: Setter<string | null>;
  ultimaHidratacionFocusRef: MutableRefObject<number>;
  refrescarAsistencias: () => Promise<void>;
  reportarErrorSync: (mensaje: string) => void;
}

export function useSesion({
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
}: EstadoSesion) {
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
      void refrescarAsistencias();
    };
    const intervalo = setInterval(refrescar, INTERVALO_REFRESCO_DATOS_MS);
    return () => clearInterval(intervalo);
  }, [usuarioActual?.rol, refrescarAsistencias]);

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
          arg3 !== undefined ? arg3 : rolFiltro === "ADMIN" ? CLAVE_ADMIN_DEFAULT : CLAVE_ALUMNO_DEFAULT;
      } else if (arg2 !== undefined) {
        emailEfectivo = (arg1 || "").trim();
        passwordEfectivo = arg2;
      } else if (arg1 === "ADMIN" || arg1 === "ALUMNO") {
        rolFiltro = arg1;
        emailEfectivo = rolFiltro === "ADMIN" ? "admin@atlasgym.com" : "lucia.fernandez@mail.com";
        passwordEfectivo = rolFiltro === "ADMIN" ? CLAVE_ADMIN_DEFAULT : CLAVE_ALUMNO_DEFAULT;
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

  return {
    iniciarSesion,
    cerrarSesion,
    guardarPerfilUsuario,
    actualizarUsuarioActual,
  };
}
