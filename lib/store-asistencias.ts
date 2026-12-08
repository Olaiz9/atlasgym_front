// lib/store-asistencias.ts
// Acciones del store (lib/store.tsx) sobre asistencias y consultas de socios y pagos.
// Los estados viven en store.tsx; este hook recibe los que usa y devuelve las acciones.
import { useCallback, type Dispatch, type SetStateAction } from "react";
import { Alumno, Pago, Plan, RegistroAsistencia, estadoCuentaDeAlumno } from "./types";
import { fechaLocalHoy } from "./date-utils";
import {
  normalizarDni,
  estaSesionActiva,
  calcularCupoSemanalAsistencia,
  fusionarAsistenciasDeFecha,
  fusionarAsistenciasDeRango,
} from "./asistencia-utils";
import {
  apiCheckInTotem,
  apiEliminarAsistencia,
  apiGetAsistencias,
  getStoredJwtToken,
  isApiRuntimeEnabled,
} from "./api-client";
import { mapAsistenciaDtoToFront, parseNumericId } from "./api-mappers";
import {
  formatearMensajeErrorSync,
  guardarCacheLocalAsistencias,
  marcarSincronizadoConBackend,
  usaCacheLocal,
} from "./store-cache-local";

type Setter<T> = Dispatch<SetStateAction<T>>;

export interface EstadoAsistencias {
  alumnos: Alumno[];
  setAlumnos: Setter<Alumno[]>;
  pagos: Pago[];
  planes: Plan[];
  asistencias: RegistroAsistencia[];
  setAsistencias: Setter<RegistroAsistencia[]>;
  reportarErrorSync: (mensaje: string) => void;
}

export function useAsistencias({
  alumnos,
  setAlumnos,
  pagos,
  planes,
  asistencias,
  setAsistencias,
  reportarErrorSync,
}: EstadoAsistencias) {
  const refrescarAsistencias = useCallback(async () => {
    if (!isApiRuntimeEnabled() || !getStoredJwtToken()) return;
    const hoy = fechaLocalHoy();
    try {
      // Polling liviano O(Hoy): consulta únicamente los ingresos de hoy (?fecha=YYYY-MM-DD)
      // y los fusiona en memoria sin transferir años de historia ni reescribir localStorage si no cambió nada.
      const asistenciasHoyDto = await apiGetAsistencias({ fecha: hoy });
      if (Array.isArray(asistenciasHoyDto)) {
        marcarSincronizadoConBackend();
        const mapeadasHoy = asistenciasHoyDto.map(mapAsistenciaDtoToFront);
        setAsistencias((prev) => fusionarAsistenciasDeFecha(prev, mapeadasHoy, hoy));
      }
    } catch {}
  }, []);

  const cargarHistorialAsistenciasRango = useCallback(
    async (
      desde: string,
      hasta: string
    ): Promise<{ ok: boolean; cantidad?: number; error?: string }> => {
      if (!desde || !hasta) {
        return { ok: false, error: "Seleccioná las fechas Desde y Hasta." };
      }
      if (desde > hasta) {
        return { ok: false, error: "La fecha Desde no puede ser mayor que Hasta." };
      }
      if (!isApiRuntimeEnabled() || !getStoredJwtToken()) {
        return { ok: true, cantidad: 0 };
      }
      try {
        const dto = await apiGetAsistencias({ desde, hasta });
        if (Array.isArray(dto)) {
          marcarSincronizadoConBackend();
          const mapeadas = dto.map(mapAsistenciaDtoToFront);
          setAsistencias((prev) => fusionarAsistenciasDeRango(prev, mapeadas, desde, hasta));
          return { ok: true, cantidad: mapeadas.length };
        }
        return { ok: false, error: "Respuesta inválida del servidor." };
      } catch (err: unknown) {
        const msg = formatearMensajeErrorSync("consultar el historial de asistencias", err);
        reportarErrorSync(msg);
        return { ok: false, error: msg };
      }
    },
    [reportarErrorSync]
  );

  const getAlumno = useCallback((id: string) => alumnos.find((a) => a.id === id), [alumnos]);

  const getEstadoCuenta = useCallback(
    (alumnoId: string) => {
      const alumno = alumnos.find((a) => a.id === alumnoId);
      return estadoCuentaDeAlumno(
        alumnoId,
        pagos,
        alumno?.fechaAlta,
        alumno ? alumno.activo : true,
        undefined,
        alumno?.fechaReactivacion
      );
    },
    [alumnos, pagos]
  );

  const getPagosDeAlumno = useCallback(
    (alumnoId: string) =>
      pagos
        .filter((p) => p.alumnoId === alumnoId)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [pagos]
  );

  const registrarAsistenciaPorDni = useCallback(
    (dniIngresado: string, opciones?: { omitirApiRemota?: boolean }) => {
      const dniLimpio = normalizarDni(dniIngresado);
      if (!dniLimpio) {
        return { ok: false, motivo: "Por favor ingresá un número de DNI válido." };
      }

      const alumno = alumnos.find((a) => a.dni && normalizarDni(a.dni) === dniLimpio);
      if (!alumno) {
        return {
          ok: false,
          motivo: "DNI no registrado en el sistema. Por favor consultá en recepción.",
        };
      }

      if (!alumno.activo) {
        return {
          ok: false,
          motivo:
            "El socio se encuentra inactivo. Acercate a recepción para reactivar tu cuenta.",
          alumno,
        };
      }

      const estado = getEstadoCuenta(alumno.id);
      const hoy = fechaLocalHoy();

      const asistenciaPreviaHoy = asistencias.find(
        (a) => a.alumnoId === alumno.id && a.fecha === hoy && estaSesionActiva(a.timestamp)
      );

      if (asistenciaPreviaHoy) {
        const cupoPrevio = calcularCupoSemanalAsistencia(
          asistenciaPreviaHoy,
          asistencias,
          planes,
          alumnos
        );
        return {
          ok: false,
          yaRegistrado: true,
          alumno,
          estadoCuenta: estado,
          motivo: `Ya registraste tu ingreso hoy a las ${asistenciaPreviaHoy.hora} hs. Tu sesión de entrenamiento continúa activa.`,
          asistenciasSemana: cupoPrevio.asistenciasSemana,
          limiteDiasSemana: cupoPrevio.limiteDiasSemana,
          excedeLimiteSemanal: cupoPrevio.excedeLimiteSemanal,
        };
      }

      const ahora = new Date();
      const horaStr = ahora.toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "America/Argentina/Buenos_Aires",
      });

      const tempId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `asist-${Date.now()}`;

      const borrador: RegistroAsistencia = {
        id: tempId,
        alumnoId: alumno.id,
        alumnoNombre: alumno.nombre,
        alumnoDni: alumno.dni || dniLimpio,
        fecha: hoy,
        hora: horaStr,
        timestamp: Date.now(),
        estadoCuenta: estado,
        planNombre: alumno.plan || "Pase Libre",
        metodo: "DNI_TOTEM",
      };

      const cupo = calcularCupoSemanalAsistencia(borrador, asistencias, planes, alumnos);
      const nueva: RegistroAsistencia = {
        ...borrador,
        asistenciasSemana: cupo.asistenciasSemana,
        limiteDiasSemana: cupo.limiteDiasSemana,
        excedeLimiteSemanal: cupo.excedeLimiteSemanal,
      };

      setAsistencias((prev) => {
        const actualizadas = [nueva, ...prev];
        guardarCacheLocalAsistencias(actualizadas);
        if (typeof window !== "undefined") {
          try {
            if (typeof BroadcastChannel !== "undefined") {
              const bc = new BroadcastChannel("atlas_asistencias_channel");
              bc.postMessage({ tipo: "NUEVA_ASISTENCIA", asistencias: actualizadas });
              bc.close();
            }
          } catch {}
        }
        return actualizadas;
      });

      setAlumnos((prev) => {
        const actualizados = prev.map((a) =>
          a.id === alumno.id ? { ...a, ultimaAsistencia: hoy } : a
        );
        if (typeof window !== "undefined" && usaCacheLocal()) {
          try {
            localStorage.setItem("atlas_alumnos_v1", JSON.stringify(actualizados));
          } catch {}
        }
        return actualizados;
      });

      if (isApiRuntimeEnabled() && !opciones?.omitirApiRemota) {
        apiCheckInTotem(dniLimpio)
          .then((res) => {
            if (res.ok && res.asistenciaId != null) {
              setAsistencias((prev) =>
                prev.map((a) =>
                  a.id === tempId
                    ? {
                        ...a,
                        id: String(res.asistenciaId),
                        asistenciasSemana: res.asistenciasSemana ?? a.asistenciasSemana,
                        limiteDiasSemana:
                          res.limiteDiasSemana !== undefined
                            ? res.limiteDiasSemana
                            : a.limiteDiasSemana,
                        excedeLimiteSemanal: res.excedeLimiteSemanal ?? a.excedeLimiteSemanal,
                      }
                    : a
                )
              );
            }
          })
          .catch(() => {});
      }

      return {
        ok: true,
        alumno,
        estadoCuenta: estado,
        asistenciasSemana: cupo.asistenciasSemana,
        limiteDiasSemana: cupo.limiteDiasSemana,
        excedeLimiteSemanal: cupo.excedeLimiteSemanal,
      };
    },
    [alumnos, asistencias, planes, getEstadoCuenta]
  );

  const eliminarAsistencia = useCallback(
    (id: string) => {
      let respaldoAsistencias: RegistroAsistencia[] = [];
      setAsistencias((prev) => {
        respaldoAsistencias = prev;
        const eliminada = prev.find((a) => a.id === id);
        const filtradas = prev.filter((a) => a.id !== id);
        // Limpiar conteos cacheados del socio eliminado para recalcular cupo semanal exacto al instante
        const actualizadas = eliminada
          ? filtradas.map((a) =>
              a.alumnoId === eliminada.alumnoId
                ? { ...a, asistenciasSemana: undefined, excedeLimiteSemanal: undefined }
                : a
            )
          : filtradas;
        guardarCacheLocalAsistencias(actualizadas);
        if (typeof window !== "undefined") {
          try {
            if (typeof BroadcastChannel !== "undefined") {
              const bc = new BroadcastChannel("atlas_asistencias_channel");
              bc.postMessage({ tipo: "ELIMINAR_ASISTENCIA", asistencias: actualizadas });
              bc.close();
            }
          } catch {}
        }
        return actualizadas;
      });

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiEliminarAsistencia(numId)
          .then(() => {
            refrescarAsistencias();
          })
          .catch((err: unknown) => {
            setAsistencias(respaldoAsistencias);
            reportarErrorSync(formatearMensajeErrorSync("eliminar el registro de asistencia", err));
          });
      }
    },
    [refrescarAsistencias, reportarErrorSync]
  );

  return {
    refrescarAsistencias,
    cargarHistorialAsistenciasRango,
    getAlumno,
    getEstadoCuenta,
    getPagosDeAlumno,
    registrarAsistenciaPorDni,
    eliminarAsistencia,
  };
}
