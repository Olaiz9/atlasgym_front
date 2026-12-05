// lib/store-alumnos.ts
// Acciones del store (lib/store.tsx) sobre socios: alta, edición, baja, credenciales, importación y estado en asistencias.
// Los estados viven en store.tsx; este hook recibe los que usa y devuelve las acciones.
import { useCallback, useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import {
  Alumno,
  Pago,
  Plan,
  Rutina,
  RegistroAsistencia,
  UsuarioSesion,
  estadoCuentaDeAlumno,
} from "./types";
import { fechaLocalHoy } from "./date-utils";
import { ejecutarBajaAlumno } from "./plan-utils";
import { normalizarDni } from "./asistencia-utils";
import { generarUsernameAlumno } from "./validators";
import {
  apiActualizarAlumno,
  apiAsignarCredencialesAlumno,
  apiBlanquearClaveAlumno,
  apiCrearAlumno,
  apiDarDeBajaAlumno,
  apiGetAlumno,
  apiGetAlumnos,
  apiGetPagos,
  apiImportarAlumnosMasivo,
  esErrorDeRed,
  EVENTO_SESION_EXPIRADA,
  getStoredJwtToken,
  isApiRuntimeEnabled,
  RespuestaImportacionMasivaDto,
} from "./api-client";
import { FilaImportacionAlumno } from "./csv-import";
import {
  mapAlumnoDtoToFront,
  mapAlumnoFrontToRequestDto,
  mapPagoDtoToFront,
  parseNumericId,
} from "./api-mappers";
import {
  esConflictoDeVersion,
  formatearMensajeErrorSync,
  guardarCacheLocalAsistencias,
  usaCacheLocal,
} from "./store-cache-local";
import type { ResultadoAgregarAlumno } from "./store-tipos";

type Setter<T> = Dispatch<SetStateAction<T>>;

export interface EstadoAlumnos {
  alumnos: Alumno[];
  setAlumnos: Setter<Alumno[]>;
  alumnosRef: MutableRefObject<Alumno[]>;
  pagos: Pago[];
  setPagos: Setter<Pago[]>;
  rutinas: Rutina[];
  setRutinas: Setter<Rutina[]>;
  planes: Plan[];
  setAsistencias: Setter<RegistroAsistencia[]>;
  usuarioActual: UsuarioSesion | null;
  reportarErrorSync: (mensaje: string) => void;
}

export function useAlumnos({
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
}: EstadoAlumnos) {
  const agregarAlumno = useCallback(
    async (alumno: Omit<Alumno, "id">): Promise<ResultadoAgregarAlumno> => {
      const planEncontrado = planes.find(
        (p) => p.id === alumno.planId || p.nombre.toLowerCase() === alumno.plan.toLowerCase()
      );
      const tempId = crypto.randomUUID();
      const nuevo: Alumno = {
        ...alumno,
        id: tempId,
        usuario: alumno.usuario || undefined,
        planId: alumno.planId || planEncontrado?.id,
        plan: planEncontrado ? planEncontrado.nombre : alumno.plan,
      };
      // Con servidor, el socio entra a la lista recién cuando el servidor lo confirma: si el pedido
      // falla o se corta (recargar, cerrar la pestaña), no queda un socio que en realidad no existe.
      if (isApiRuntimeEnabled()) {
        if (!getStoredJwtToken()) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
          }
          return {
            ok: false,
            error: "Tu sesión ha expirado. Iniciá sesión nuevamente para dar de alta al socio.",
            status: 401,
          };
        }
        try {
          const creadoDto = await apiCrearAlumno(mapAlumnoFrontToRequestDto(nuevo));
          const mapeado = mapAlumnoDtoToFront(creadoDto);
          setAlumnos((prev) => [mapeado, ...prev.filter((a) => a.id !== mapeado.id)]);
          return { ok: true, alumno: mapeado };
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          reportarErrorSync(formatearMensajeErrorSync("dar de alta al alumno", err));
          const error = esErrorDeRed(err)
            ? "No pudimos confirmar el alta. Buscá al socio por DNI antes de volver a cargarlo."
            : err instanceof Error && err.message
            ? err.message
            : "No se pudo dar de alta al socio.";
          return { ok: false, error, status };
        }
      }

      // Modo local / demo (sin backend)
      setAlumnos((prev) => [nuevo, ...prev]);
      return { ok: true, alumno: nuevo };
    },
    [planes, reportarErrorSync]
  );

  const actualizarAlumno = useCallback(
    (id: string, cambios: Partial<Omit<Alumno, "id">>) => {
      const alumnoAnterior = alumnosRef.current.find((a) => a.id === id) ?? null;
      if (!alumnoAnterior) return;

      let planId = cambios.planId ?? alumnoAnterior.planId;
      let plan = cambios.plan ?? alumnoAnterior.plan;
      if (cambios.plan && !cambios.planId) {
        const encontrado = planes.find(
          (p) => p.nombre.toLowerCase() === cambios.plan!.toLowerCase()
        );
        if (encontrado) planId = encontrado.id;
      } else if (cambios.planId && !cambios.plan) {
        const encontrado = planes.find((p) => p.id === cambios.planId);
        if (encontrado) plan = encontrado.nombre;
      }
      const alumnoActualizado: Alumno = { ...alumnoAnterior, ...cambios, planId, plan };
      // Igual que el back: reactivar deja la fecha para la regla de 60 días (la respuesta del servidor la confirma).
      if (cambios.activo === true && alumnoAnterior.activo === false) {
        alumnoActualizado.fechaReactivacion = fechaLocalHoy();
      }

      // La ref se actualiza ya, para que otra edición en el mismo instante parta de esta.
      alumnosRef.current = alumnosRef.current.map((a) => (a.id === id ? alumnoActualizado : a));
      setAlumnos((prev) => prev.map((a) => (a.id === id ? alumnoActualizado : a)));

      if (cambios.activo !== undefined) {
        setPagos((prev) =>
          prev.map((p) => (p.alumnoId === id ? { ...p, alumnoActivo: cambios.activo } : p))
        );
      }

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiActualizarAlumno(numId, mapAlumnoFrontToRequestDto(alumnoActualizado))
          .then((dto) => {
            const mapeado = mapAlumnoDtoToFront(dto);
            setAlumnos((prev) => prev.map((a) => (a.id === id ? mapeado : a)));
          })
          .catch(async (err: unknown) => {
            setAlumnos((prev) => prev.map((a) => (a.id === id ? alumnoAnterior : a)));
            // El otro titular cambió la ficha antes: mostrar la versión del servidor, no la vieja
            if (esConflictoDeVersion(err)) {
              const fresco = await apiGetAlumno(numId).catch(() => null);
              if (fresco) {
                const mapeado = mapAlumnoDtoToFront(fresco);
                setAlumnos((prev) => prev.map((a) => (a.id === id ? mapeado : a)));
              }
              reportarErrorSync(err instanceof Error ? err.message : "Otro titular cambió este socio.");
              return;
            }
            reportarErrorSync(formatearMensajeErrorSync("actualizar los datos del socio", err));
          });
      }
    },
    [planes, reportarErrorSync]
  );

  const eliminarAlumno = useCallback(
    (id: string) => {
      // Baja lógica: el socio pasa a Inactivos y nunca se borra. Si vuelve, se reactiva
      // con su ficha e historial (no se le cobra inscripción de nuevo).
      const respaldoAlumnos = alumnos;
      const respaldoPagos = pagos;
      const respaldoRutinas = rutinas;

      const { alumnos: nuevosAlumnos, pagos: nuevosPagos, rutinas: nuevasRutinas } =
        ejecutarBajaAlumno(id, alumnos, pagos, rutinas);

      setAlumnos(nuevosAlumnos);
      setPagos(nuevosPagos);
      setRutinas(nuevasRutinas);

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiDarDeBajaAlumno(numId).catch((err: unknown) => {
          setAlumnos(respaldoAlumnos);
          setPagos(respaldoPagos);
          setRutinas(respaldoRutinas);
          reportarErrorSync(formatearMensajeErrorSync("dar de baja al socio", err));
        });
      }
    },
    [alumnos, pagos, rutinas, reportarErrorSync]
  );

  const asignarCredencialesAlumno = useCallback(
    async (alumnoId: string, usuario: string, password: string) => {
      const u = usuario.trim();
      const p = password.trim();
      if (!u || !p) return;

      const numId = parseNumericId(alumnoId);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        await apiAsignarCredencialesAlumno(numId, u, p);
      }

      setAlumnos((prev) =>
        prev.map((a) => (a.id === alumnoId ? { ...a, usuario: u } : a))
      );
    },
    []
  );

  const blanquearClaveAlumno = useCallback(
    async (
      alumnoId: string
    ): Promise<{ ok: boolean; usuario?: string; claveTemporal?: string; error?: string }> => {
      const alumno = alumnos.find((a) => a.id === alumnoId);
      const numId = parseNumericId(alumnoId);

      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        try {
          // El servidor genera la clave al azar y la devuelve solo en esta respuesta.
          const dto = await apiBlanquearClaveAlumno(numId);
          const mapeado = mapAlumnoDtoToFront(dto.alumno);
          setAlumnos((prev) => prev.map((a) => (a.id === alumnoId ? { ...a, ...mapeado } : a)));
          return { ok: true, usuario: dto.usuario, claveTemporal: dto.claveTemporal };
        } catch (err: unknown) {
          const msg = formatearMensajeErrorSync("generar la clave temporal del socio", err);
          reportarErrorSync(msg);
          return { ok: false, error: msg };
        }
      }

      // Modo demo sin servidor: el login de demo acepta el DNI.
      const dniLimpio = alumno?.dni ? normalizarDni(alumno.dni) : "";
      return {
        ok: true,
        usuario: alumno?.usuario || alumno?.dni,
        claveTemporal: dniLimpio || "alumno123",
      };
    },
    [alumnos, reportarErrorSync]
  );

  const importarAlumnosMasivo = useCallback(
    async (
      filas: FilaImportacionAlumno[]
    ): Promise<{ ok: boolean; resumen?: RespuestaImportacionMasivaDto; error?: string }> => {
      if (!filas || filas.length === 0) {
        return { ok: false, error: "No hay filas válidas para importar." };
      }

      if (isApiRuntimeEnabled() && getStoredJwtToken()) {
        try {
          const resumen = await apiImportarAlumnosMasivo(filas);
          const [alumnosFresh, pagosFresh] = await Promise.all([
            apiGetAlumnos(),
            apiGetPagos(),
          ]);
          setAlumnos(alumnosFresh.map(mapAlumnoDtoToFront));
          setPagos(pagosFresh.map(mapPagoDtoToFront));
          return { ok: true, resumen };
        } catch (err: unknown) {
          const msg = formatearMensajeErrorSync("importar el padrón masivo de socios", err);
          reportarErrorSync(msg);
          return { ok: false, error: msg };
        }
      }

      // Modo local / demo sin backend
      let creados = 0;
      let actualizados = 0;
      let pagosIniciales = 0;
      const hoy = fechaLocalHoy();
      const copiaAlumnos = [...alumnos];
      const nuevosPagosLocales: Pago[] = [];

      for (const f of filas) {
        const dniLimpio = normalizarDni(f.dni);
        const planObj =
          planes.find(
            (p) => f.planNombre && p.nombre.toLowerCase().includes(f.planNombre.toLowerCase())
          ) || planes[0];
        const planNombre = planObj?.nombre || f.planNombre || "Pase Libre";
        const idxExistente = copiaAlumnos.findIndex(
          (a) => a.dni && normalizarDni(a.dni) === dniLimpio
        );

        let alumnoTarget: Alumno;
        if (idxExistente >= 0) {
          alumnoTarget = {
            ...copiaAlumnos[idxExistente],
            nombre: f.nombre,
            celular: f.celular || copiaAlumnos[idxExistente].celular,
            email: f.email || copiaAlumnos[idxExistente].email,
            planId: planObj?.id || copiaAlumnos[idxExistente].planId,
            plan: planNombre,
            activo: true,
          };
          copiaAlumnos[idxExistente] = alumnoTarget;
          actualizados++;
        } else {
          alumnoTarget = {
            id: crypto.randomUUID(),
            nombre: f.nombre,
            dni: dniLimpio,
            usuario: generarUsernameAlumno(f.nombre, dniLimpio),
            celular: f.celular,
            email: f.email,
            planId: planObj?.id,
            plan: planNombre,
            fechaAlta: f.ultimoPeriodoPago ? `${f.ultimoPeriodoPago}-05` : hoy,
            activo: true,
          };
          copiaAlumnos.unshift(alumnoTarget);
          creados++;
        }

        if (f.ultimoPeriodoPago && /^\d{4}-\d{2}$/.test(f.ultimoPeriodoPago)) {
          const monto = f.montoUltimoPago || planObj?.precio || 25000;
          nuevosPagosLocales.push({
            id: crypto.randomUUID(),
            alumnoId: alumnoTarget.id,
            alumnoNombreHistorico: alumnoTarget.nombre,
            planId: planObj?.id,
            plan: planNombre,
            monto,
            montoAbonado: monto,
            saldoPendiente: 0,
            fecha: `${f.ultimoPeriodoPago}-05`,
            periodoMes: f.ultimoPeriodoPago,
            cantidadMeses: 1,
            metodo: f.metodoPago || "Efectivo",
            estado: "PAGADO",
            registradoPor: usuarioActual?.nombre || "Importación CSV",
          });
          pagosIniciales++;
        }
      }

      setAlumnos(copiaAlumnos);
      if (nuevosPagosLocales.length > 0) {
        setPagos((prev) => [...nuevosPagosLocales, ...prev]);
      }

      return {
        ok: true,
        resumen: {
          procesados: filas.length,
          creados,
          actualizados,
          pagosInicialesRegistrados: pagosIniciales,
          omitidos: 0,
          advertencias: [],
        },
      };
    },
    [alumnos, planes, usuarioActual, reportarErrorSync]
  );

  const marcarAsistenciaAlumno = useCallback((id: string, fecha?: string) => {
    const hoy = fecha || fechaLocalHoy();
    setAlumnos((prev) => prev.map((a) => (a.id === id ? { ...a, ultimaAsistencia: hoy } : a)));
  }, []);

  const sincronizarEstadoEnAsistenciasHoy = useCallback(
    (alumnoId: string, listaPagos: Pago[]) => {
      const alumno = alumnos.find((a) => a.id === alumnoId);
      const nuevoEstado = estadoCuentaDeAlumno(
        alumnoId,
        listaPagos,
        alumno?.fechaAlta,
        alumno ? alumno.activo : true,
        undefined,
        alumno?.fechaReactivacion
      );
      setAsistencias((asistPrev) => {
        const actualizadas = asistPrev.map((asist) =>
          asist.alumnoId === alumnoId && asist.fecha === fechaLocalHoy()
            ? { ...asist, estadoCuenta: nuevoEstado }
            : asist
        );
        guardarCacheLocalAsistencias(actualizadas);
        if (typeof window !== "undefined") {
          try {
            if (typeof BroadcastChannel !== "undefined") {
              const bc = new BroadcastChannel("atlas_asistencias_channel");
              bc.postMessage({ tipo: "ACTUALIZAR_ASISTENCIAS", asistencias: actualizadas });
              bc.close();
            }
          } catch {}
        }
        return actualizadas;
      });
    },
    [alumnos]
  );

  useEffect(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      try {
        localStorage.setItem("atlas_alumnos_v1", JSON.stringify(alumnos));
      } catch {}
    }
  }, [alumnos]);

  return {
    agregarAlumno,
    actualizarAlumno,
    eliminarAlumno,
    asignarCredencialesAlumno,
    blanquearClaveAlumno,
    importarAlumnosMasivo,
    marcarAsistenciaAlumno,
    sincronizarEstadoEnAsistenciasHoy,
  };
}
