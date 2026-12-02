// app/finanzas/page.tsx
"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { AlertCircle, Clock, Plus, Search, ChevronDown, Ban, Download, Landmark, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useAppData } from "@/lib/store";
import { coincideBusqueda } from "@/lib/utils";
import { formatFechaAR, formatearMes, fechaLocalHoy, periodoMesActual } from "@/lib/date-utils";
import { EstadoPago, Pago, ESTADO_PAGO_STYLES, obtenerPeriodoFinCubierto, obtenerMontoRecaudadoPago, obtenerSaldoPendientePago, calcularArqueoCajaLocal } from "@/lib/types";
import { construirUrlWaMe, mensajeRecordatorioCuotaWhatsapp, tieneCelularWhatsappValido } from "@/lib/whatsapp-utils";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { useToast } from "@/components/ui/toast";
import { useDebounce } from "@/lib/use-debounce";
import { alumnoDePagoEstaDeBaja, nombreDelPago } from "@/lib/pago-historial";
import { descargarCSV } from "@/lib/export-utils";
import { SelectorMes } from "./_components/selector-mes";
import { VistaCuotasAlumno } from "./_components/vista-cuotas-alumno";
import { CobrarPorParametro } from "./_components/cobrar-por-parametro";
import { ModalConfirmarEstadoPago } from "./_components/modal-confirmar-estado-pago";
import { ModalAnularPago } from "./_components/modal-anular-pago";
import { ModalCompletarSaldo } from "./_components/modal-completar-saldo";
import { ModalDatosCobro } from "./_components/modal-datos-cobro";
import { type CobroPreseleccionado, ModalRegistrarPago } from "./_components/modal-registrar-pago";

const FILTROS: { label: string; value: EstadoPago | "TODOS" }[] = [
  { label: "Todos", value: "TODOS" },
  { label: "Pagados", value: "PAGADO" },
  { label: "Señas parciales", value: "PARCIAL" },
  { label: "Pendientes", value: "PENDIENTE" },
  { label: "Vencidos", value: "VENCIDO" },
  { label: "Anulados", value: "ANULADO" },
];

const ESTADO_STYLES = ESTADO_PAGO_STYLES;

function mesActualISO() {
  return periodoMesActual();
}

export default function FinanzasPage() {
  const {
    alumnos,
    planes,
    pagos,
    agregarPago,
    refrescarPagos,
    actualizarEstadoPago,
    completarSaldoPago,
    anularPago,
    asignarCredencialesAlumno,
    getAlumno,
    getEstadoCuenta,
    usuarioActual,
    datosCobro,
    guardarDatosCobro,
  } = useAppData();
  const { toast } = useToast();
  const [modalDatosCobro, setModalDatosCobro] = useState(false);

  const [mes, setMes] = useState<string>(() => mesActualISO());
  const [verTodos, setVerTodos] = useState(false);
  const [filtro, setFiltro] = useState<EstadoPago | "TODOS">("TODOS");
  const [filtroMetodo, setFiltroMetodo] = useState<string>("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const busquedaDebounced = useDebounce(busqueda, 250);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [cobroPreseleccionado, setCobroPreseleccionado] = useState<CobroPreseleccionado | null>(null);
  const [dniPreseleccionado, setDniPreseleccionado] = useState<string | null>(null);
  const [pagoAAnular, setPagoAAnular] = useState<Pago | null>(null);
  const [pagoACompletar, setPagoACompletar] = useState<Pago | null>(null);
  // Un toque mal en la tabla movía plata de la caja sin aviso: el cambio de estado se confirma antes.
  const [cambioEstado, setCambioEstado] = useState<{ pago: Pago; estado: EstadoPago } | null>(null);
  const [fechaArqueo, setFechaArqueo] = useState<string>(() => fechaLocalHoy());

  const [paginaActual, setPaginaActual] = useState(1);
  const [elementosPorPagina, setElementosPorPagina] = useState(15);

  const pagosDelMes = useMemo(() => {
    if (verTodos) return pagos;
    return pagos.filter((p) => (p.periodoMes || p.fecha.slice(0, 7)) === mes);
  }, [pagos, mes, verTodos]);

  const arqueoCaja = useMemo(
    () => (verTodos ? calcularArqueoCajaLocal(pagos) : calcularArqueoCajaLocal(pagos, fechaArqueo)),
    [pagos, fechaArqueo, verTodos]
  );

  const metrica = useMemo(() => {
    const ingresosDelMes = pagosDelMes.reduce(
      (acc, p) => acc + obtenerMontoRecaudadoPago(p),
      0
    );
    const pendientesYParciales = pagosDelMes.filter(
      (p) => p.estado === "PENDIENTE" || p.estado === "PARCIAL"
    );
    const vencidos = pagosDelMes.filter((p) => p.estado === "VENCIDO");
    const morososSocios = alumnos.filter(
      (a) => a.activo && getEstadoCuenta(a.id) === "MOROSO"
    ).length;

    return {
      ingresosDelMes,
      pendientesMonto: pendientesYParciales.reduce(
        (acc, p) => acc + obtenerSaldoPendientePago(p),
        0
      ),
      pendientesCount: pendientesYParciales.length,
      vencidosMonto: vencidos.reduce(
        (acc, p) => acc + obtenerSaldoPendientePago(p),
        0
      ),
      vencidosCount: vencidos.length,
      morosos: morososSocios,
    };
  }, [pagosDelMes, alumnos, getEstadoCuenta]);

  const pagosFiltrados = useMemo(() => {
    const q = busquedaDebounced;
    return pagosDelMes.filter((p) => {
      const coincideFiltro = filtro === "TODOS" || p.estado === filtro;
      const coincideMetodo = filtroMetodo === "TODOS" || p.metodo.toLowerCase() === filtroMetodo.toLowerCase();
      const nombreAlumno = nombreDelPago(p, getAlumno(p.alumnoId));
      const coincideTexto = coincideBusqueda(q, nombreAlumno, p.alumnoNombreHistorico, p.plan, p.metodo, p.registradoPor);
      return coincideFiltro && coincideMetodo && coincideTexto;
    });
  }, [pagosDelMes, filtro, filtroMetodo, busquedaDebounced, getAlumno]);

  useEffect(() => {
    setPaginaActual(1);
  }, [busquedaDebounced, filtro, filtroMetodo, mes, verTodos]);

  const totalPaginas = Math.ceil(pagosFiltrados.length / elementosPorPagina) || 1;
  const pagosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * elementosPorPagina;
    return pagosFiltrados.slice(inicio, inicio + elementosPorPagina);
  }, [pagosFiltrados, paginaActual, elementosPorPagina]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalAbierto(false); setDniPreseleccionado(null);
        setPagoAAnular(null);
        setPagoACompletar(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // La ficha del socio llega con ?cobrarSocio=<id>&periodo=YYYY-MM&meses=N o ?completar=<idPago>
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const alumnoId = params.get("cobrarSocio");
    const pagoId = params.get("completar");
    if (!alumnoId && !pagoId) return;
    if (alumnoId) {
      const periodo = params.get("periodo") ?? "";
      const meses = Number(params.get("meses"));
      setCobroPreseleccionado({
        alumnoId,
        periodo: /^\d{4}-\d{2}$/.test(periodo) ? periodo : undefined,
        meses: Number.isInteger(meses) && meses >= 1 && meses <= 24 ? meses : undefined,
      });
      setModalAbierto(true);
    }
    const pago = pagos.find((p) => p.id === pagoId && p.estado === "PARCIAL");
    if (pago) setPagoACompletar(pago);
    window.history.replaceState(null, "", "/finanzas");
    // Solo al entrar: después el modal ya vive por su cuenta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!usuarioActual) {
    return null;
  }

  if (usuarioActual.rol === "ALUMNO") {
    return <VistaCuotasAlumno usuario={usuarioActual} />;
  }

  const exportarCSVFinanzas = () => {
    const encabezados = [
      "ID",
      "Alumno",
      "Plan",
      "Monto Total Cuota",
      "Monto Abonado",
      "Saldo Pendiente",
      "Fecha Pago",
      "Periodo Mes",
      "Meses Cubiertos",
      "Periodo Fin Cubierto",
      "Método",
      "Estado",
      "Cobrado Por",
      "Anulado Por",
      "Motivo Anulación",
    ];
    const filas = pagosDelMes.map((p) => {
      const alumno = getAlumno(p.alumnoId);
      const nombre = nombreDelPago(p, alumno) + (alumnoDePagoEstaDeBaja(p, alumno) ? " (Alumno dado de baja)" : "");
      const inicioPeriodo = p.periodoMes || p.fecha.slice(0, 7);
      return [
        p.id,
        nombre,
        p.plan,
        p.monto.toString(),
        obtenerMontoRecaudadoPago(p).toString(),
        obtenerSaldoPendientePago(p).toString(),
        p.fecha,
        inicioPeriodo,
        String(p.cantidadMeses ?? 1),
        obtenerPeriodoFinCubierto(p) || inicioPeriodo,
        p.metodo,
        p.estado,
        p.registradoPor || "-",
        p.anuladoPor || "-",
        p.motivoAnulacion || "-",
      ];
    });
    const sufijo = verTodos ? "historico_completo" : mes;
    descargarCSV(`finanzas_atlas_gym_${sufijo}`, encabezados, filas);
    toast("Planilla de finanzas exportada a CSV con éxito", "success");
  };

  const handleNuevoPago = async (
    nuevo: Omit<Pago, "id"> & { usuarioApp?: string; passwordApp?: string }
  ) => {
    const resultado = await agregarPago(nuevo);
    if (!resultado.ok) return resultado;
    setModalAbierto(false); setDniPreseleccionado(null);
    if (nuevo.usuarioApp && nuevo.passwordApp) {
      toast(
        `Pago registrado y credenciales activadas para "${nuevo.usuarioApp}"`,
        "success"
      );
    } else if (nuevo.estado === "PARCIAL" || (nuevo.montoAbonado && nuevo.montoAbonado < nuevo.monto)) {
      toast("Seña parcial registrada. Queda saldo pendiente a completar.", "success");
    } else {
      toast("Pago registrado con éxito", "success");
    }
    return resultado;
  };

  const confirmarAnulacion = async (motivo: string) => {
    if (!pagoAAnular) return;
    const res = await anularPago(pagoAAnular.id, motivo);
    if (res.ok) {
      setPagoAAnular(null);
      toast("Comprobante anulado y preservado en auditoría de caja", "info");
    } else {
      toast(res.error || "No se pudo anular el comprobante", "error");
    }
  };

  const confirmarCompletarSaldo = async (metodo: string) => {
    if (!pagoACompletar) return;
    const res = await completarSaldoPago(pagoACompletar.id, metodo);
    if (res.ok) {
      setPagoACompletar(null);
      toast("Saldo completado: cuota acreditada como PAGADA", "success");
    } else {
      toast(res.error || "No se pudo completar el saldo", "error");
    }
  };

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-10 overflow-x-hidden px-4 pb-28 pt-6 sm:px-5 md:gap-12 md:px-14 md:pb-16 md:pt-12">
      {/* ENCABEZADO */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-sm text-slate-500">{verTodos ? "Historial completo" : formatearMes(mes)}</p>
            <h1 className="text-4xl font-bold uppercase text-white md:text-[40px]">Finanzas y caja</h1>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <button
              onClick={() => setModalDatosCobro(true)}
              title={
                datosCobro.alias
                  ? `Alias vigente: ${datosCobro.alias}. Tocá para cambiarlo.`
                  : "Cargá el alias de transferencia que ven los alumnos"
              }
              className={`flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-medium ${
                datosCobro.alias
                  ? "border-slate-800 text-slate-300 hover:bg-slate-900"
                  : "border-amber-400/50 text-amber-300 hover:bg-amber-500/10"
              }`}
            >
              <Landmark className="size-4 shrink-0" />
              {datosCobro.alias ? "Datos de cobro" : "Cargar alias"}
            </button>
            <button
              onClick={exportarCSVFinanzas}
              title="Exportar planilla actual a archivo CSV / Excel"
              className="flex h-11 items-center gap-2 rounded-xl border border-slate-800 px-4 text-sm font-medium text-slate-300 hover:bg-slate-900"
            >
              <Download className="size-4 shrink-0" />
              Exportar CSV
            </button>
            <button
              onClick={() => {
                setCobroPreseleccionado(null);
                setModalAbierto(true);
              }}
              className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <Plus className="size-4 shrink-0" />
              Registrar pago
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SelectorMes
            value={mes}
            disabled={verTodos}
            onChange={(v) => {
              setMes(v);
              setVerTodos(false);
            }}
          />
          <button
            type="button"
            onClick={() => {
              setMes(mesActualISO());
              setVerTodos(false);
            }}
            className="h-11 rounded-full border border-slate-800 px-4 text-sm font-medium text-slate-300 hover:bg-slate-900"
          >
            Mes actual
          </button>
          <button
            type="button"
            aria-pressed={verTodos}
            onClick={() => setVerTodos((v) => !v)}
            className={`h-11 rounded-full px-4 text-sm font-medium ${
              verTodos ? "bg-slate-200 text-slate-950" : "border border-slate-800 text-slate-300 hover:bg-slate-900"
            }`}
          >
            Ver todos
          </button>
        </div>
      </div>

      {/* CAJA: franja con el total y el desglose (del día o acumulado de todos los meses) */}
      <section aria-labelledby="titulo-caja" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-caja" className="text-base font-semibold text-slate-300">
            {verTodos
              ? "Caja acumulada (todos los meses)"
              : fechaArqueo === fechaLocalHoy()
              ? "Caja de hoy"
              : `Caja del ${formatFechaAR(fechaArqueo)}`}
          </h2>
          {!verTodos && (
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-[13px] text-slate-500">
                Ver otro día
                <input
                  type="date"
                  aria-label="Fecha de arqueo de caja"
                  value={fechaArqueo}
                  onChange={(e) => e.target.value && setFechaArqueo(e.target.value)}
                  className="h-11 rounded-xl border border-slate-800 bg-slate-900 px-3 text-sm text-slate-200 outline-none focus:border-blue-500"
                />
              </label>
              {fechaArqueo !== fechaLocalHoy() && (
                <button
                  type="button"
                  onClick={() => setFechaArqueo(fechaLocalHoy())}
                  className="h-11 rounded-xl border border-slate-800 px-3 text-sm text-slate-300 hover:bg-slate-900"
                >
                  Hoy
                </button>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 border-y border-slate-800 lg:grid-cols-4">
          <div className="flex flex-col gap-1 py-4 pr-4 md:py-5">
            <span className="text-[13px] text-slate-500">Total cobrado ({arqueoCaja.cantidadCobros})</span>
            <span className="text-xl font-semibold text-white md:text-2xl">${arqueoCaja.totalRecaudado.toLocaleString("es-AR")}</span>
          </div>
          {[
            { label: "Efectivo", valor: arqueoCaja.totalEfectivo },
            { label: "Transferencia / MP", valor: arqueoCaja.totalTransferencia },
            { label: "Tarjeta", valor: arqueoCaja.totalTarjeta },
          ].map((m, i) => (
            <div
              key={m.label}
              className={`flex flex-col gap-1 border-slate-800 py-4 md:py-5 ${
                i === 0 ? "border-l pl-4 md:pl-6" : i === 1 ? "border-t pr-4 lg:border-l lg:border-t-0 lg:pl-6" : "border-l border-t pl-4 md:pl-6 lg:border-t-0"
              }`}
            >
              <span className="text-[13px] text-slate-500">{m.label}</span>
              <span className="text-lg font-medium text-slate-200 md:text-xl">${m.valor.toLocaleString("es-AR")}</span>
            </div>
          ))}
        </div>
        <p className="text-[13px] text-slate-500">
          {arqueoCaja.porOperador.length === 0
            ? verTodos
              ? "Sin cobros registrados."
              : "Sin cobros registrados en esta fecha."
            : `Por titular: ${arqueoCaja.porOperador
                .map((op) => `${op.operador} $${op.totalRecaudado.toLocaleString("es-AR")} (${op.cantidadOperaciones})`)
                .join(", ")}.`}
          {arqueoCaja.cantidadParciales > 0 &&
            ` ${arqueoCaja.cantidadParciales} seña(s) con $${arqueoCaja.saldoPendienteParciales.toLocaleString("es-AR")} por completar.`}
          {arqueoCaja.cantidadAnulados > 0 &&
            ` ${arqueoCaja.cantidadAnulados} anulado(s) por $${arqueoCaja.montoAnulado.toLocaleString("es-AR")}, fuera de la caja.`}
        </p>
      </section>

      {/* MOVIMIENTOS: la tabla es lo principal */}
      <section aria-labelledby="titulo-movimientos" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-movimientos" className="text-xl font-semibold text-white">
            {verTodos ? "Todos los movimientos" : "Movimientos del mes"}
          </h2>
          <label className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            <input
              id="buscar-finanzas"
              aria-label="Buscar alumno"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar socio u operador..."
              className="h-11 w-full rounded-xl border border-slate-800 bg-slate-900 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500/60"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por estado">
          {FILTROS.map((f) => {
            const cantidad = f.value === "TODOS" ? pagosDelMes.length : pagosDelMes.filter((p) => p.estado === f.value).length;
            const activo = filtro === f.value;
            return (
              <button
                key={f.value}
                aria-pressed={activo}
                onClick={() => setFiltro(f.value)}
                className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm ${
                  activo ? "bg-slate-200 font-semibold text-slate-950" : "border border-slate-800 text-slate-300 hover:bg-slate-900"
                }`}
              >
                {f.label}
                <span className={activo ? "font-normal" : "text-slate-500"}>{cantidad}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por medio de pago">
          <span className="text-[13px] text-slate-500">Medio de pago:</span>
          {["TODOS", "Efectivo", "Transferencia", "Tarjeta"].map((met) => (
            <button
              key={met}
              aria-pressed={filtroMetodo === met}
              onClick={() => setFiltroMetodo(met)}
              className={`h-9 rounded-lg px-3 text-[13px] ${
                filtroMetodo === met ? "bg-slate-800 font-semibold text-white" : "text-slate-400 hover:bg-slate-900"
              }`}
            >
              {met === "TODOS" ? "Todos" : met}
            </button>
          ))}
        </div>

        <div className="relative overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full min-w-[860px] border-collapse text-[15px]">
            <thead>
              <tr className="bg-slate-900/60 text-left text-[13px] text-slate-500">
                <th className="px-5 py-3 font-medium">Alumno</th>
                <th className="px-5 py-3 font-medium">Período</th>
                <th className="px-5 py-3 text-right font-medium">Importe</th>
                <th className="px-5 py-3 font-medium">Cobro</th>
                <th className="px-5 py-3 font-medium">Estado</th>
                <th className="px-5 py-3"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {pagosPaginados.map((pago) => {
                const alumno = getAlumno(pago.alumnoId);
                const esAnulado = pago.estado === "ANULADO";
                const esParcial = pago.estado === "PARCIAL";
                const abonado = obtenerMontoRecaudadoPago(pago);
                const saldo = obtenerSaldoPendientePago(pago);
                const requiereRecordatorio =
                  pago.estado === "PARCIAL" || pago.estado === "PENDIENTE" || pago.estado === "VENCIDO";
                const puedeWhatsapp = requiereRecordatorio && alumno && tieneCelularWhatsappValido(alumno.celular);

                return (
                  <tr key={pago.id} className={`border-t border-slate-800 ${esAnulado ? "text-slate-500" : ""}`}>
                    <td className="px-5 py-4">
                      {alumno ? (
                        <Link
                          href={`/alumnos/${alumno.id}`}
                          className={`block font-semibold hover:underline ${esAnulado ? "text-slate-500 line-through" : "text-white"}`}
                        >
                          {nombreDelPago(pago, alumno)}
                        </Link>
                      ) : (
                        <span className="block italic text-slate-500">{nombreDelPago(pago, alumno)}</span>
                      )}
                      {alumno?.dni && <span className="mt-0.5 block text-[13px] text-slate-500">DNI {alumno.dni}</span>}
                      {alumnoDePagoEstaDeBaja(pago, alumno) && (
                        <span className="mt-0.5 block text-[13px] text-amber-400">Alumno dado de baja</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {pago.periodoMes || pago.fecha.slice(0, 7)}
                      <span className="mt-0.5 block text-[13px] text-slate-500">
                        {pago.plan}
                        {(pago.cantidadMeses ?? 1) > 1 && (
                          <span title={`Cubre hasta ${obtenerPeriodoFinCubierto(pago) || ""}`}>, {pago.cantidadMeses} meses</span>
                        )}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right tabular-nums">
                      <span className={esAnulado ? "line-through" : "text-white"}>
                        ${(esParcial ? abonado : pago.monto).toLocaleString("es-AR")}
                      </span>
                      {esParcial && (
                        <span className="mt-0.5 block text-[13px] text-slate-500">resta ${saldo.toLocaleString("es-AR")}</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {esAnulado ? `Anulado${pago.anuladoPor ? ` por ${pago.anuladoPor}` : ""}` : pago.metodo}
                      <span className="mt-0.5 block text-[13px] text-slate-500">
                        {esAnulado && pago.motivoAnulacion
                          ? `Motivo: ${pago.motivoAnulacion}`
                          : [pago.registradoPor, formatFechaAR(pago.fecha)].filter(Boolean).join(", ")}
                      </span>
                      {pago.comprobante && (
                        <span className="block max-w-[180px] truncate text-[13px] text-slate-500" title={pago.comprobante}>
                          {pago.comprobante}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {esAnulado ? (
                        <span className="text-sm text-slate-500">Anulado</span>
                      ) : esParcial ? (
                        <span className="inline-flex items-center gap-1.5 text-sm text-amber-400">
                          <Clock className="size-3.5" />Seña parcial
                        </span>
                      ) : (
                        <span className="relative inline-flex items-center gap-1.5">
                          {pago.estado === "PAGADO" ? null : pago.estado === "VENCIDO" ? (
                            <AlertCircle className="size-3.5 text-rose-400" />
                          ) : (
                            <Clock className="size-3.5 text-amber-400" />
                          )}
                          <select
                            aria-label="Cambiar estado del pago"
                            value={pago.estado}
                            onChange={(e) => setCambioEstado({ pago, estado: e.target.value as EstadoPago })}
                            className={`cursor-pointer appearance-none bg-transparent pr-5 text-sm outline-none ${ESTADO_STYLES[pago.estado]}`}
                          >
                            <option value="PAGADO" className="bg-slate-900 text-white">Pagado</option>
                            <option value="PENDIENTE" className="bg-slate-900 text-white">Pendiente</option>
                            <option value="VENCIDO" className="bg-slate-900 text-white">Vencido</option>
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-0 size-3.5 opacity-60" />
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {esParcial && (
                          <button
                            type="button"
                            onClick={() => setPagoACompletar(pago)}
                            title={`Completar saldo restante ($${saldo.toLocaleString("es-AR")})`}
                            className="h-11 whitespace-nowrap rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500"
                          >
                            Completar saldo
                          </button>
                        )}
                        {!esAnulado && (
                          <details className="relative">
                            <summary
                              aria-label={`Más acciones para ${alumno?.nombre ?? "este pago"}`}
                              className="flex size-11 cursor-pointer list-none items-center justify-center rounded-xl text-slate-400 hover:bg-slate-900 [&::-webkit-details-marker]:hidden"
                            >
                              <MoreHorizontal className="size-5" />
                            </summary>
                            <div className="absolute right-0 z-20 mt-1 flex w-56 flex-col rounded-xl border border-slate-700 bg-slate-900 py-1 text-left shadow-xl">
                              {puedeWhatsapp && alumno?.celular && (
                                <a
                                  href={construirUrlWaMe(
                                    alumno.celular,
                                    mensajeRecordatorioCuotaWhatsapp({
                                      nombre: alumno.nombre,
                                      plan: pago.plan,
                                      estadoPago: pago.estado,
                                      saldoPendiente: saldo,
                                      montoTotal: pago.monto,
                                      periodoMes: pago.periodoMes || pago.fecha.slice(0, 7),
                                      aliasPago: datosCobro.alias,
                                    })
                                  )}
                                  target="atlas_whatsapp_tab"
                                  rel="noopener noreferrer"
                                  className="flex min-h-11 items-center gap-2.5 px-4 text-sm text-slate-200 hover:bg-slate-800"
                                >
                                  <WhatsAppIcon className="size-4 fill-current" />
                                  Recordar por WhatsApp
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setPagoAAnular(pago)}
                                aria-label={`Anular comprobante de ${alumno?.nombre ?? "este socio"}`}
                                className="flex min-h-11 items-center gap-2.5 px-4 text-left text-sm text-rose-300 hover:bg-slate-800"
                              >
                                <Ban className="size-4" />
                                Anular comprobante
                              </button>
                            </div>
                          </details>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {pagosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    {verTodos
                      ? "No se encontraron pagos con ese criterio."
                      : `Todavía no hay pagos registrados en ${formatearMes(mes)}. Arrancá agregando el primero.`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {pagosFiltrados.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 text-sm text-slate-500 sm:flex-row">
            <div className="flex items-center gap-2">
              <span>
                Mostrando {(paginaActual - 1) * elementosPorPagina + 1} a{" "}
                {Math.min(paginaActual * elementosPorPagina, pagosFiltrados.length)} de {pagosFiltrados.length}
              </span>
              <select
                aria-label="Pagos por página"
                value={elementosPorPagina}
                onChange={(e) => {
                  setElementosPorPagina(Number(e.target.value));
                  setPaginaActual(1);
                }}
                className="h-11 rounded-xl border border-slate-800 bg-slate-900 px-2.5 text-slate-300 outline-none"
              >
                <option value={15} className="bg-slate-900 text-white">15 por página</option>
                <option value={30} className="bg-slate-900 text-white">30 por página</option>
                <option value={50} className="bg-slate-900 text-white">50 por página</option>
                <option value={100} className="bg-slate-900 text-white">100 por página</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                disabled={paginaActual === 1}
                className="h-11 rounded-xl border border-slate-800 px-4 text-slate-300 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="px-1 text-slate-400">Página {paginaActual} de {totalPaginas}</span>
              <button
                onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                disabled={paginaActual === totalPaginas}
                className="h-11 rounded-xl border border-slate-800 px-4 text-slate-300 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </section>

      {/* RESUMEN DEL MES: al final, en una línea */}
      <section aria-labelledby="titulo-mes" className="flex flex-col gap-3">
        <h2 id="titulo-mes" className="text-base font-semibold text-slate-300">
          {verTodos ? "Resumen total" : "Resumen del mes"}
        </h2>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-slate-800 pt-4 text-[15px] text-slate-400">
          <span>
            {verTodos ? "Ingresos netos totales" : "Ingresos del mes"}
            <strong className="ml-2 font-semibold text-white">${metrica.ingresosDelMes.toLocaleString("es-AR")}</strong>
          </span>
          <span>
            Saldos y cuotas pendientes
            <strong className="ml-2 font-semibold text-white">${metrica.pendientesMonto.toLocaleString("es-AR")}</strong>
            <span className="ml-1 text-[13px] text-slate-500">({metrica.pendientesCount})</span>
          </span>
          <span>
            Cuotas vencidas
            <strong className="ml-2 font-semibold text-white">${metrica.vencidosMonto.toLocaleString("es-AR")}</strong>
            <span className="ml-1 text-[13px] text-slate-500">({metrica.vencidosCount})</span>
          </span>
          <span>
            Socios morosos hoy<strong className="ml-2 font-semibold text-white">{metrica.morosos}</strong>
          </span>
          <button
            type="button"
            onClick={() => setFiltro("VENCIDO")}
            className="flex h-11 items-center rounded-xl border border-slate-800 px-4 text-sm text-slate-300 hover:bg-slate-900 sm:ml-auto"
          >
            Ver cuotas vencidas
          </button>
        </div>
      </section>

      <Suspense fallback={null}>
        <CobrarPorParametro
          alumnos={alumnos}
          onSeleccionar={(dni) => {
            setCobroPreseleccionado(null);
            setDniPreseleccionado(dni);
            setModalAbierto(true);
          }}
        />
      </Suspense>
      {modalAbierto && (
        <ModalRegistrarPago
          alumnos={alumnos}
          planes={planes}
          pagos={pagos}
          getEstadoCuenta={getEstadoCuenta}
          cobrador={usuarioActual.nombre}
          preseleccion={cobroPreseleccionado}
          alumnoInicialDni={dniPreseleccionado ?? undefined}
          onClose={() => { setModalAbierto(false); setDniPreseleccionado(null); }}
          onSubmit={handleNuevoPago}
          onConsultarPagos={refrescarPagos}
          onAsignarCredenciales={asignarCredencialesAlumno}
        />
      )}

      {pagoAAnular && (
        <ModalAnularPago
          pago={pagoAAnular}
          nombreAlumno={getAlumno(pagoAAnular.alumnoId)?.nombre ?? pagoAAnular.alumnoNombreHistorico ?? "este socio"}
          onCancel={() => setPagoAAnular(null)}
          onConfirm={confirmarAnulacion}
        />
      )}

      {modalDatosCobro && (
        <ModalDatosCobro
          aliasActual={datosCobro.alias}
          titularActual={datosCobro.titular}
          actualizadoPor={datosCobro.actualizadoPor}
          actualizadoEn={datosCobro.actualizadoEn}
          onCancel={() => setModalDatosCobro(false)}
          onGuardar={async (datos) => {
            const res = await guardarDatosCobro(datos);
            if (res.ok) {
              setModalDatosCobro(false);
              toast(
                datos.alias.trim()
                  ? "Datos de cobro actualizados: los alumnos ya ven el nuevo alias."
                  : "Alias quitado: los alumnos verán que abonan en recepción.",
                "success"
              );
            }
            return res;
          }}
        />
      )}
      {cambioEstado && (
        <ModalConfirmarEstadoPago
          pago={cambioEstado.pago}
          estadoNuevo={cambioEstado.estado}
          nombreAlumno={getAlumno(cambioEstado.pago.alumnoId)?.nombre ?? cambioEstado.pago.alumnoNombreHistorico ?? "este socio"}
          onCancel={() => setCambioEstado(null)}
          onConfirm={() => {
            actualizarEstadoPago(cambioEstado.pago.id, cambioEstado.estado);
            setCambioEstado(null);
          }}
        />
      )}
      {pagoACompletar && (
        <ModalCompletarSaldo
          pago={pagoACompletar}
          nombreAlumno={getAlumno(pagoACompletar.alumnoId)?.nombre ?? pagoACompletar.alumnoNombreHistorico ?? "este socio"}
          onCancel={() => setPagoACompletar(null)}
          onConfirm={confirmarCompletarSaldo}
        />
      )}
    </div>
  );
}
