// lib/store-pagos.ts
// Acciones del store (lib/store.tsx) sobre pagos, señas parciales, anulaciones y datos de cobro.
// Los estados viven en store.tsx; este hook recibe los que usa y devuelve las acciones.
import { useCallback, useEffect, type Dispatch, type SetStateAction } from "react";
import {
  Alumno,
  DatosCobro,
  EstadoPago,
  Pago,
  UsuarioSesion,
  movimientosDeCaja,
  obtenerSaldoPendientePago,
} from "./types";
import { fechaLocalHoy } from "./date-utils";
import {
  apiActualizarConfiguracionCobro,
  apiActualizarEstadoPago,
  apiAnularPago,
  apiCompletarSaldoPago,
  apiGetPagos,
  apiRegistrarPago,
  esErrorDeRed,
  EVENTO_SESION_EXPIRADA,
  getStoredJwtToken,
  isApiRuntimeEnabled,
} from "./api-client";
import {
  mapPagoDtoToFront,
  mapPagoFrontToRequestDto,
  parseNumericId,
} from "./api-mappers";
import { formatearMensajeErrorSync, usaCacheLocal } from "./store-cache-local";
import type { ResultadoAgregarPago } from "./store-tipos";

type Setter<T> = Dispatch<SetStateAction<T>>;

export interface EstadoPagos {
  alumnos: Alumno[];
  setAlumnos: Setter<Alumno[]>;
  pagos: Pago[];
  setPagos: Setter<Pago[]>;
  setDatosCobro: Setter<DatosCobro>;
  usuarioActual: UsuarioSesion | null;
  sincronizarEstadoEnAsistenciasHoy: (alumnoId: string, listaPagos: Pago[]) => void;
  reportarErrorSync: (mensaje: string) => void;
}

export function usePagos({
  alumnos,
  setAlumnos,
  pagos,
  setPagos,
  setDatosCobro,
  usuarioActual,
  sincronizarEstadoEnAsistenciasHoy,
  reportarErrorSync,
}: EstadoPagos) {
  const refrescarPagos = useCallback(async (): Promise<boolean> => {
    if (!isApiRuntimeEnabled() || !getStoredJwtToken()) return false;
    try {
      const dtos = await apiGetPagos();
      if (Array.isArray(dtos)) {
        setPagos(dtos.map(mapPagoDtoToFront));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const agregarPago = useCallback(
    async (
      pago: Omit<Pago, "id"> & { usuarioApp?: string; passwordApp?: string }
    ): Promise<ResultadoAgregarPago> => {
      const { usuarioApp, passwordApp, ...pagoBase } = pago;
      const alumno = alumnos.find((a) => a.id === pagoBase.alumnoId);
      const alumnoNombreHistorico = pagoBase.alumnoNombreHistorico || alumno?.nombre || "Alumno Atlas";
      const planId = pagoBase.planId || alumno?.planId;

      if (isApiRuntimeEnabled()) {
        const token = getStoredJwtToken();
        if (!token) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
          }
          const msg = "Tu sesión ha expirado. Iniciá sesión nuevamente para registrar el cobro.";
          return { ok: false, error: msg, status: 401 };
        }

        try {
          const reqDto = mapPagoFrontToRequestDto({ ...pago, planId });
          const dto = await apiRegistrarPago(reqDto);
          const mapeado = mapPagoDtoToFront(dto);

          setPagos((prev) => {
            const nuevos = [mapeado, ...prev.filter((p) => p.id !== mapeado.id)];
            sincronizarEstadoEnAsistenciasHoy(pagoBase.alumnoId, nuevos);
            return nuevos;
          });

          if (usuarioApp?.trim()) {
            setAlumnos((prev) =>
              prev.map((a) => (a.id === pagoBase.alumnoId ? { ...a, usuario: usuarioApp.trim() } : a))
            );
          }

          return { ok: true, pago: mapeado };
        } catch (err: unknown) {
          const status = (err as { status?: number })?.status;
          const esRed = esErrorDeRed(err) || (err instanceof Error &&
            (err.name === "AbortError" || err.name === "TimeoutError"));

          if (esRed) {
            const msgIncierto =
              "No pudimos confirmar el resultado. Revisá los pagos antes de volver a cobrar";
            reportarErrorSync(formatearMensajeErrorSync("registrar el cobro de cuota", err));
            return { ok: false, error: msgIncierto, esIncierto: true, status };
          }

          const mensajeError = err instanceof Error ? err.message : "Error al registrar el cobro";
          reportarErrorSync(formatearMensajeErrorSync("registrar el cobro de cuota", err));
          return { ok: false, error: mensajeError, esIncierto: false, status };
        }
      }

      // Modo local / demo / Vitest sin backend (solo cuando isApiRuntimeEnabled() es false)
      const tempId = crypto.randomUUID();
      const esParcial =
        pagoBase.montoAbonado != null &&
        pagoBase.montoAbonado > 0 &&
        pagoBase.montoAbonado < pagoBase.monto;
      const estadoEfectivo: EstadoPago = esParcial ? "PARCIAL" : pagoBase.estado;
      const montoAbonadoEfectivo = esParcial
        ? pagoBase.montoAbonado!
        : estadoEfectivo === "PAGADO"
        ? pagoBase.monto
        : 0;
      const nuevoPago: Pago = {
        ...pagoBase,
        estado: estadoEfectivo,
        montoAbonado: montoAbonadoEfectivo,
        saldoPendiente:
          estadoEfectivo === "PAGADO" ? 0 : Math.max(0, pagoBase.monto - montoAbonadoEfectivo),
        registradoPor: pagoBase.registradoPor || usuarioActual?.nombre || "Admin",
        alumnoNombreHistorico,
        planId,
        id: tempId,
      };

      if (usuarioApp?.trim()) {
        setAlumnos((prev) =>
          prev.map((a) => (a.id === pagoBase.alumnoId ? { ...a, usuario: usuarioApp.trim() } : a))
        );
      }

      setPagos((prev) => {
        const nuevosPagos = [nuevoPago, ...prev];
        sincronizarEstadoEnAsistenciasHoy(pagoBase.alumnoId, nuevosPagos);
        return nuevosPagos;
      });

      return { ok: true, pago: nuevoPago };
    },
    [alumnos, usuarioActual, sincronizarEstadoEnAsistenciasHoy, reportarErrorSync]
  );

  const actualizarEstadoPago = useCallback(
    (id: string, estado: EstadoPago) => {
      let pagoAnterior: Pago | undefined;
      let alumnoIdAfectado: string | undefined;

      setPagos((prev) => {
        const objetivo = prev.find((p) => p.id === id);
        if (objetivo) {
          pagoAnterior = objetivo;
          alumnoIdAfectado = objetivo.alumnoId;
        }
        const nuevosPagos = prev.map((p) =>
          p.id === id
            ? {
                ...p,
                estado,
                montoAbonado: estado === "PAGADO" ? p.monto : estado === "PARCIAL" ? p.montoAbonado : 0,
                saldoPendiente: estado === "PAGADO" || estado === "ANULADO" ? 0 : p.monto,
              }
            : p
        );
        if (alumnoIdAfectado) {
          sincronizarEstadoEnAsistenciasHoy(alumnoIdAfectado, nuevosPagos);
        }
        return nuevosPagos;
      });

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        apiActualizarEstadoPago(numId, estado)
          .then((dto) => {
            const mapeado = mapPagoDtoToFront(dto);
            setPagos((prev) => prev.map((p) => (p.id === id ? mapeado : p)));
          })
          .catch((err: unknown) => {
            if (pagoAnterior) {
              setPagos((prev) => {
                const revertidos = prev.map((p) => (p.id === id ? pagoAnterior! : p));
                if (alumnoIdAfectado) {
                  sincronizarEstadoEnAsistenciasHoy(alumnoIdAfectado, revertidos);
                }
                return revertidos;
              });
            }
            reportarErrorSync(formatearMensajeErrorSync("actualizar el estado del pago", err));
          });
      }
    },
    [sincronizarEstadoEnAsistenciasHoy, reportarErrorSync]
  );

  const guardarDatosCobro = useCallback(
    async (datos: { alias: string; titular: string }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const cfg = await apiActualizarConfiguracionCobro({
          alias: datos.alias.trim(),
          titular: datos.titular.trim(),
        });
        setDatosCobro({
          alias: cfg?.alias || "",
          titular: cfg?.titular || "",
          actualizadoPor: cfg?.actualizadoPor || undefined,
          actualizadoEn: cfg?.actualizadoEn || undefined,
        });
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : "No se pudieron guardar los datos de cobro.",
        };
      }
    },
    []
  );

  const completarSaldoPago = useCallback(
    async (id: string, metodo?: string): Promise<{ ok: boolean; error?: string }> => {
      let pagoRespaldo: Pago | undefined;
      const hoy = fechaLocalHoy();

      setPagos((prev) => {
        pagoRespaldo = prev.find((p) => p.id === id);
        // El comprobante conserva fecha/método/titular de la seña; el saldo se agrega como
        // movimiento de caja propio (hoy, con su método y con quien lo cobra).
        const nuevosPagos = prev.map((p) =>
          p.id === id
            ? {
                ...p,
                estado: "PAGADO" as EstadoPago,
                montoAbonado: p.monto,
                saldoPendiente: 0,
                movimientos: [
                  ...movimientosDeCaja(p),
                  {
                    tipo: "SALDO",
                    monto: obtenerSaldoPendientePago(p),
                    metodo: metodo || p.metodo,
                    fecha: hoy,
                    registradoPor: usuarioActual?.nombre || "Admin",
                  },
                ],
              }
            : p
        );
        if (pagoRespaldo) {
          sincronizarEstadoEnAsistenciasHoy(pagoRespaldo.alumnoId, nuevosPagos);
        }
        return nuevosPagos;
      });

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        try {
          const dto = await apiCompletarSaldoPago(numId, metodo);
          const mapeado = mapPagoDtoToFront(dto);
          setPagos((prev) => {
            const actualizados = prev.map((p) => (p.id === id ? mapeado : p));
            if (mapeado.alumnoId) {
              sincronizarEstadoEnAsistenciasHoy(mapeado.alumnoId, actualizados);
            }
            return actualizados;
          });
        } catch (err: unknown) {
          if (pagoRespaldo) {
            setPagos((prev) => {
              const restaurados = prev.map((p) => (p.id === id ? pagoRespaldo! : p));
              sincronizarEstadoEnAsistenciasHoy(pagoRespaldo!.alumnoId, restaurados);
              return restaurados;
            });
          }
          const msg = formatearMensajeErrorSync("completar el saldo pendiente de la cuota", err);
          reportarErrorSync(msg);
          return { ok: false, error: msg };
        }
      }

      return { ok: true };
    },
    [usuarioActual, sincronizarEstadoEnAsistenciasHoy, reportarErrorSync]
  );

  const anularPago = useCallback(
    async (id: string, motivo: string): Promise<{ ok: boolean; error?: string }> => {
      const motivoLimpio = motivo.trim();
      if (!motivoLimpio) {
        return { ok: false, error: "Ingresá el motivo de anulación del comprobante." };
      }

      let pagoRespaldo: Pago | undefined;
      const ahoraIso = new Date().toISOString();
      const operador = usuarioActual?.nombre || "Admin";

      setPagos((prev) => {
        pagoRespaldo = prev.find((p) => p.id === id);
        const nuevosPagos = prev.map((p) =>
          p.id === id
            ? {
                ...p,
                estado: "ANULADO" as EstadoPago,
                saldoPendiente: 0,
                anuladoPor: operador,
                fechaAnulacion: ahoraIso,
                motivoAnulacion: motivoLimpio,
              }
            : p
        );
        if (pagoRespaldo) {
          sincronizarEstadoEnAsistenciasHoy(pagoRespaldo.alumnoId, nuevosPagos);
        }
        return nuevosPagos;
      });

      const numId = parseNumericId(id);
      if (numId != null && isApiRuntimeEnabled() && getStoredJwtToken()) {
        try {
          const dto = await apiAnularPago(numId, motivoLimpio);
          const mapeado = mapPagoDtoToFront(dto);
          setPagos((prev) => {
            const actualizados = prev.map((p) => (p.id === id ? mapeado : p));
            if (mapeado.alumnoId) {
              sincronizarEstadoEnAsistenciasHoy(mapeado.alumnoId, actualizados);
            }
            return actualizados;
          });
        } catch (err: unknown) {
          if (pagoRespaldo) {
            setPagos((prev) => {
              const restaurados = prev.map((p) => (p.id === id ? pagoRespaldo! : p));
              sincronizarEstadoEnAsistenciasHoy(pagoRespaldo!.alumnoId, restaurados);
              return restaurados;
            });
          }
          const msg = formatearMensajeErrorSync("anular el comprobante de pago", err);
          reportarErrorSync(msg);
          return { ok: false, error: msg };
        }
      }

      return { ok: true };
    },
    [usuarioActual, sincronizarEstadoEnAsistenciasHoy, reportarErrorSync]
  );

  const eliminarPago = useCallback(
    (id: string) => {
      void anularPago(id, "Anulación administrativa");
    },
    [anularPago]
  );

  // Persistir entidades en localStorage
  useEffect(() => {
    if (typeof window !== "undefined" && usaCacheLocal()) {
      try {
        localStorage.setItem("atlas_pagos_v1", JSON.stringify(pagos));
      } catch {}
    }
  }, [pagos]);

  return {
    refrescarPagos,
    agregarPago,
    actualizarEstadoPago,
    guardarDatosCobro,
    completarSaldoPago,
    anularPago,
    eliminarPago,
  };
}
