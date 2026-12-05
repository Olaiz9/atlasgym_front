// lib/store-catalogos.ts
// Acciones del store (lib/store.tsx) sobre planes, videoteca, rutinas e historial de entrenamiento.
// Los estados viven en store.tsx; este hook recibe los que usa y devuelve las acciones.
import { useCallback, useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { Alumno, Rutina, VideoTecnica, Plan, SesionEntrenamiento } from "./types";
import { fechaLocalHoy } from "./date-utils";
import { puedeEliminarPlan, sincronizarNombrePlanEnAlumnos } from "./plan-utils";
import {
  apiActualizarPlan,
  apiActualizarRutina,
  apiAsignarRutina,
  apiCrearPlan,
  apiCrearRutina,
  apiCrearVideo,
  apiEliminarPlan,
  apiEliminarRutina,
  apiEliminarVideo,
  apiGuardarSesion,
  getStoredJwtToken,
  isApiRuntimeEnabled,
} from "./api-client";
import {
  mapPlanDtoToFront,
  mapPlanFrontToRequestDto,
  mapRutinaDtoToFront,
  mapRutinaFrontToRequestDto,
  mapSesionDtoToFront,
  mapSesionFrontToRequestDto,
  mapVideoDtoToFront,
  mapVideoFrontToDto,
  parseNumericId,
} from "./api-mappers";
import { formatearMensajeErrorSync, usaCacheLocal } from "./store-cache-local";

type Setter<T> = Dispatch<SetStateAction<T>>;

export interface EstadoCatalogos {
  alumnos: Alumno[];
  setAlumnos: Setter<Alumno[]>;
  rutinas: Rutina[];
  setRutinas: Setter<Rutina[]>;
  rutinasRef: MutableRefObject<Rutina[]>;
  videosTecnica: VideoTecnica[];
  setVideosTecnica: Setter<VideoTecnica[]>;
  planes: Plan[];
  setPlanes: Setter<Plan[]>;
  planesRef: MutableRefObject<Plan[]>;
  sesionesEntrenamiento: SesionEntrenamiento[];
  setSesionesEntrenamiento: Setter<SesionEntrenamiento[]>;
  reportarErrorSync: (mensaje: string) => void;
}

export function useCatalogos({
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
}: EstadoCatalogos) {
  const agregarRutina = useCallback(
    (rutina: Omit<Rutina, "id">) => {
      const tempId = crypto.randomUUID();
      const nueva: Rutina = { ...rutina, id: tempId };
      setRutinas((prev) => [nueva, ...prev]);

      if (isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiCrearRutina(mapRutinaFrontToRequestDto(rutina))
          .then((dto) => {
            const mapeada = mapRutinaDtoToFront(dto);
            setRutinas((prev) => prev.map((r) => (r.id === tempId ? mapeada : r)));
          })
          .catch((err: unknown) => {
            setRutinas((prev) => prev.filter((r) => r.id !== tempId));
            reportarErrorSync(formatearMensajeErrorSync("guardar la rutina", err));
          });
      }

      return nueva;
    },
    [reportarErrorSync]
  );

  const actualizarRutina = useCallback(
    (id: string, cambios: Partial<Omit<Rutina, "id">>) => {
      const rutinaAnterior = rutinasRef.current.find((r) => r.id === id) ?? null;
      if (!rutinaAnterior) return;
      const rutinaCombinada: Rutina = { ...rutinaAnterior, ...cambios };
      rutinasRef.current = rutinasRef.current.map((r) => (r.id === id ? rutinaCombinada : r));
      setRutinas((prev) => prev.map((r) => (r.id === id ? rutinaCombinada : r)));

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiActualizarRutina(numId, mapRutinaFrontToRequestDto(rutinaCombinada))
          .then((dto) => {
            const mapeada = mapRutinaDtoToFront(dto);
            setRutinas((prev) => prev.map((r) => (r.id === id ? mapeada : r)));
          })
          .catch((err: unknown) => {
            setRutinas((prev) => prev.map((r) => (r.id === id ? rutinaAnterior : r)));
            reportarErrorSync(formatearMensajeErrorSync("actualizar la rutina", err));
          });
      }
    },
    [reportarErrorSync]
  );

  const asignarRutinaAAlumno = useCallback(
    (rutinaId: string, alumnoId: string) => {
      let estadoPrevio: { tieneRutina?: boolean; rutinaId?: string } | null = null;
      setAlumnos((prev) =>
        prev.map((a) => {
          if (a.id !== alumnoId) return a;
          estadoPrevio = { tieneRutina: a.tieneRutina, rutinaId: a.rutinaId };
          return { ...a, tieneRutina: true, rutinaId };
        })
      );

      const numRutinaId = parseNumericId(rutinaId);
      const numAlumnoId = parseNumericId(alumnoId);
      if (numRutinaId != null && numAlumnoId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiAsignarRutina(numRutinaId, numAlumnoId).catch((err: unknown) => {
          if (estadoPrevio) {
            setAlumnos((prev) =>
              prev.map((a) =>
                a.id === alumnoId
                  ? { ...a, tieneRutina: estadoPrevio!.tieneRutina, rutinaId: estadoPrevio!.rutinaId }
                  : a
              )
            );
          }
          reportarErrorSync(formatearMensajeErrorSync("asignar la rutina al alumno", err));
        });
      }
    },
    [reportarErrorSync]
  );

  const eliminarRutina = useCallback(
    (id: string) => {
      const respaldoRutinas = rutinas;
      const respaldoAlumnos = alumnos;
      setRutinas((prev) => prev.filter((r) => r.id !== id));
      setAlumnos((prev) =>
        prev.map((a) => (a.rutinaId === id ? { ...a, tieneRutina: false, rutinaId: undefined } : a))
      );

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiEliminarRutina(numId).catch((err: unknown) => {
          setRutinas(respaldoRutinas);
          setAlumnos(respaldoAlumnos);
          reportarErrorSync(formatearMensajeErrorSync("eliminar la rutina", err));
        });
      }
    },
    [rutinas, alumnos, reportarErrorSync]
  );

  const getRutinaDeAlumno = useCallback(
    (alumnoId: string) => {
      const alumno = alumnos.find((a) => a.id === alumnoId);
      if (!alumno || !alumno.rutinaId) return undefined;
      return rutinas.find((r) => r.id === alumno.rutinaId);
    },
    [alumnos, rutinas]
  );

  const agregarVideoTecnica = useCallback(
    (videoData: Omit<VideoTecnica, "id">) => {
      const tempId = "v" + Date.now().toString(36);
      const nuevoVideo: VideoTecnica = {
        ...videoData,
        id: tempId,
      };
      setVideosTecnica((prev) => [nuevoVideo, ...prev]);

      if (isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiCrearVideo(mapVideoFrontToDto(videoData))
          .then((dto) => {
            const mapeado = mapVideoDtoToFront(dto);
            setVideosTecnica((prev) => prev.map((v) => (v.id === tempId ? mapeado : v)));
          })
          .catch((err: unknown) => {
            setVideosTecnica((prev) => prev.filter((v) => v.id !== tempId));
            reportarErrorSync(formatearMensajeErrorSync("guardar el video técnico", err));
          });
      }

      return nuevoVideo;
    },
    [reportarErrorSync]
  );

  // Persistir catálogos en localStorage
  useEffect(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      try {
        localStorage.setItem("atlas_rutinas_v1", JSON.stringify(rutinas));
      } catch {}
    }
  }, [rutinas]);

  useEffect(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      try {
        localStorage.setItem("atlas_videos_v2", JSON.stringify(videosTecnica));
      } catch {}
    }
  }, [videosTecnica]);

  useEffect(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      try {
        localStorage.setItem("atlas_planes_v1", JSON.stringify(planes));
      } catch {}
    }
  }, [planes]);

  const eliminarVideoTecnica = useCallback(
    (id: string) => {
      let respaldo: VideoTecnica | undefined;
      setVideosTecnica((prev) => {
        respaldo = prev.find((v) => v.id === id);
        return prev.filter((v) => v.id !== id);
      });

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiEliminarVideo(numId).catch((err: unknown) => {
          if (respaldo) {
            setVideosTecnica((prev) => [respaldo!, ...prev]);
          }
          reportarErrorSync(formatearMensajeErrorSync("eliminar el video técnico", err));
        });
      }
    },
    [reportarErrorSync]
  );

  const agregarPlan = useCallback(
    (nuevoPlanData: Omit<Plan, "id">) => {
      const tempId = "p" + Date.now().toString(36);
      const nuevo: Plan = {
        ...nuevoPlanData,
        id: tempId,
      };
      setPlanes((prev) => [...prev, nuevo]);

      if (isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiCrearPlan(mapPlanFrontToRequestDto(nuevoPlanData))
          .then((dto) => {
            const mapeado = mapPlanDtoToFront(dto);
            setPlanes((prev) => prev.map((p) => (p.id === tempId ? mapeado : p)));
          })
          .catch((err: unknown) => {
            setPlanes((prev) => prev.filter((p) => p.id !== tempId));
            reportarErrorSync(formatearMensajeErrorSync("crear el plan", err));
          });
      }

      return nuevo;
    },
    [reportarErrorSync]
  );

  const actualizarPlan = useCallback(
    (id: string, cambios: Partial<Omit<Plan, "id">>) => {
      const planAnterior = planesRef.current.find((p) => p.id === id) ?? null;
      if (!planAnterior) return;
      const planActualizado: Plan = { ...planAnterior, ...cambios };
      const respaldoAlumnos = alumnos;

      planesRef.current = planesRef.current.map((p) => (p.id === id ? planActualizado : p));
      setPlanes((prev) => prev.map((p) => (p.id === id ? planActualizado : p)));
      if (cambios.nombre) {
        setAlumnos((prev) => sincronizarNombrePlanEnAlumnos(prev, id, cambios.nombre!));
      }

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiActualizarPlan(numId, mapPlanFrontToRequestDto(planActualizado)).catch((err: unknown) => {
          setPlanes((prev) => prev.map((p) => (p.id === id ? planAnterior : p)));
          if (cambios.nombre) {
            setAlumnos(respaldoAlumnos);
          }
          reportarErrorSync(formatearMensajeErrorSync("actualizar el plan", err));
        });
      }
    },
    [alumnos, reportarErrorSync]
  );

  const eliminarPlan = useCallback(
    (id: string): { ok: boolean; motivo?: string } => {
      const chequeo = puedeEliminarPlan(id, alumnos);
      if (!chequeo.ok) {
        return chequeo;
      }
      let respaldoPlan: Plan | undefined;
      setPlanes((prev) => {
        respaldoPlan = prev.find((p) => p.id === id);
        return prev.filter((p) => p.id !== id);
      });

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiEliminarPlan(numId).catch((err: unknown) => {
          if (respaldoPlan) {
            setPlanes((prev) => [...prev, respaldoPlan!]);
          }
          reportarErrorSync(formatearMensajeErrorSync("eliminar el plan", err));
        });
      }

      return { ok: true };
    },
    [alumnos, reportarErrorSync]
  );

  // Persistir historial de entrenamiento en localStorage
  useEffect(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      try {
        localStorage.setItem("atlas_historial_v1", JSON.stringify(sesionesEntrenamiento));
      } catch {}
    }
  }, [sesionesEntrenamiento]);

  const guardarSesion = useCallback(
    (sesion: Omit<SesionEntrenamiento, "id">) => {
      const hoy = fechaLocalHoy();
      const tempId = crypto.randomUUID();
      const respaldoSesiones = sesionesEntrenamiento;

      setSesionesEntrenamiento((prev) => {
        const existeHoy = prev.findIndex(
          (s) =>
            s.alumnoId === sesion.alumnoId &&
            s.rutinaId === sesion.rutinaId &&
            s.diaId === sesion.diaId &&
            s.fecha === hoy
        );
        const nueva: SesionEntrenamiento = { ...sesion, id: tempId, fecha: hoy };
        if (existeHoy !== -1) {
          return prev.map((s, i) => (i === existeHoy ? nueva : s));
        }
        return [...prev, nueva];
      });

      if (isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiGuardarSesion(mapSesionFrontToRequestDto({ ...sesion, fecha: hoy }))
          .then((dto) => {
            const mapeada = mapSesionDtoToFront(dto);
            setSesionesEntrenamiento((prev) =>
              prev.map((s) => (s.id === tempId ? mapeada : s))
            );
          })
          .catch((err: unknown) => {
            setSesionesEntrenamiento(respaldoSesiones);
            reportarErrorSync(formatearMensajeErrorSync("guardar la sesión de entrenamiento", err));
          });
      }
    },
    [sesionesEntrenamiento, reportarErrorSync]
  );

  const getUltimaSesion = useCallback(
    (alumnoId: string, rutinaId: string, diaId: string): SesionEntrenamiento | undefined => {
      const hoy = fechaLocalHoy();
      const previas = sesionesEntrenamiento
        .filter(
          (s) =>
            s.alumnoId === alumnoId &&
            s.rutinaId === rutinaId &&
            s.diaId === diaId &&
            s.fecha < hoy
        )
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      return previas[0];
    },
    [sesionesEntrenamiento]
  );

  return {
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
  };
}
