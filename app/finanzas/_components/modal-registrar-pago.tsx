"use client";

import { useState, useMemo, useRef } from "react";
import { AlertCircle, X, Search, ChevronDown } from "lucide-react";
import Link from "next/link";
import { type ResultadoAgregarPago } from "@/lib/store";
import { inicialesDe } from "@/lib/utils";
import {
  formatFechaAR,
  formatearMes,
  calcularVencimientoCuota,
  fechaLocalHoy,
  periodoMesActual,
  sumarMesesPeriodo,
} from "@/lib/date-utils";
import {
  EstadoPago,
  Pago,
  Alumno,
  Plan,
  EstadoCuenta,
  verificarSolapamientoPeriodoPago,
} from "@/lib/types";
import { Field } from "./field";
import { Separador } from "./separador";
import { SeccionNotificarWhatsapp } from "./seccion-notificar-whatsapp";

const OPCIONES_VIGENCIA_MESES: { value: number; label: string }[] = [
  { value: 1, label: "1 mes (Mensual)" },
  { value: 2, label: "2 meses (Bimestral)" },
  { value: 3, label: "3 meses (Trimestral)" },
  { value: 6, label: "6 meses (Semestral)" },
  { value: 12, label: "12 meses (Anual)" },
];

export type CobroPreseleccionado = { alumnoId: string; periodo?: string; meses?: number };

const claseFondoHoja =
  "fixed inset-0 z-50 flex items-end justify-center bg-[#060D1F]/80 backdrop-blur-sm md:items-center md:p-4";
const claseHoja =
  "flex max-h-[92dvh] w-full min-w-0 flex-col rounded-t-3xl bg-[#13254A] text-slate-100 shadow-2xl md:max-h-[90vh] md:max-w-md md:rounded-3xl";
const claseCampoHoja =
  "h-11 w-full rounded-xl border border-[#2A4677] bg-[#0E1B36] px-3 text-[15px] text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-400";
const claseMontoGrande =
  "min-w-0 flex-1 bg-transparent font-display text-4xl font-bold text-slate-100 outline-none";

function mesActualISO() {
  return periodoMesActual();
}

// ---------- Helpers de WhatsApp ----------
export function mensajePagoTemplate(nombre: string, plan: string, monto: string, cantidadMeses: number = 1) {
  const montoFmt = monto ? `$${Number(monto).toLocaleString("es-AR")}` : "$0";
  const sufijoMeses = cantidadMeses > 1 ? ` (${cantidadMeses} meses)` : "";
  return `Hola ${nombre || "!"}! ✅ Registramos tu pago de ${montoFmt} correspondiente al plan ${plan || "tu plan"}${sufijoMeses} en ATLAS. ¡Gracias por seguir entrenando con nosotros! 💪`;
}

export function mensajeBienvenidaTemplate(nombre: string, usuario: string, password: string) {
  return `Hola ${nombre || "!"}! 🎉 Ya sos parte de ATLAS. Estos son tus datos de acceso a la app:\n\nUsuario: ${usuario || "-"}\nContraseña: ${password || "-"}\n\nPor seguridad te recomendamos cambiarla apenas ingreses. ¡Nos vemos en el gym! 💪`;
}

export function generarPassword() {
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = lower + upper + digits + symbols;

  const rnd = new Uint8Array(10);
  crypto.getRandomValues(rnd);

  const chars = [
    upper[rnd[0] % upper.length],
    lower[rnd[1] % lower.length],
    digits[rnd[2] % digits.length],
    symbols[rnd[3] % symbols.length],
    ...Array.from(rnd.slice(4), (b) => all[b % all.length]),
  ];

  const shuffleBytes = new Uint8Array(chars.length);
  crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}

function sugerirUsuarioAlumno(alumno?: Alumno): string {
  if (!alumno) return "";
  if (alumno.usuario && !alumno.usuario.includes("@")) {
    return alumno.usuario;
  }
  const baseNombre = alumno.nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .split(/\s+/)[0]
    .replace(/[^a-z0-9]/g, "");
  const sufijoDni = alumno.dni ? alumno.dni.replace(/\D/g, "").slice(-3) : "";
  return `${baseNombre}${sufijoDni}`;
}

// ---------- Modal: registrar pago ----------
export function ModalRegistrarPago({
  alumnos,
  planes,
  pagos,
  getEstadoCuenta,
  cobrador,
  preseleccion,
  alumnoInicialDni,
  onClose,
  onSubmit,
  onConsultarPagos,
  onAsignarCredenciales,
}: {
  alumnos: Alumno[];
  planes: Plan[];
  pagos: Pago[];
  getEstadoCuenta: (alumnoId: string) => EstadoCuenta;
  cobrador: string;
  preseleccion: CobroPreseleccionado | null;
  alumnoInicialDni?: string;
  onClose: () => void;
  onSubmit: (pago: Omit<Pago, "id"> & { usuarioApp?: string; passwordApp?: string }) => Promise<ResultadoAgregarPago>;
  onConsultarPagos: () => Promise<boolean>;
  onAsignarCredenciales: (alumnoId: string, usuario: string, password: string) => Promise<void>;
}) {
  const primerAlumno =
    alumnos.find((a) => a.id === preseleccion?.alumnoId) ??
    (alumnoInicialDni ? alumnos.find((a) => a.dni === alumnoInicialDni) : undefined) ??
    alumnos[0];
  const obtenerPlanYPrecio = (alumno?: Alumno) => {
    if (!alumno) return { planNombre: "", planPrecio: "" };
    const planObj = planes.find(
      (p) =>
        (alumno.planId && p.id === alumno.planId) ||
        (alumno.plan && p.nombre.trim().toLowerCase() === alumno.plan.trim().toLowerCase())
    );
    return {
      planNombre: planObj?.nombre ?? alumno.plan ?? "",
      planPrecio: planObj ? String(planObj.precio) : "",
    };
  };

  const inicial = obtenerPlanYPrecio(primerAlumno);
  const mesesIniciales = preseleccion?.meses ?? 1;

  const [busquedaAlumno, setBusquedaAlumno] = useState("");
  const [esSeniaParcial, setEsSeniaParcial] = useState(false);
  const [montoSenia, setMontoSenia] = useState("");
  const [form, setForm] = useState({
    alumnoId: primerAlumno?.id ?? "",
    plan: inicial.planNombre,
    monto: inicial.planPrecio ? String(Number(inicial.planPrecio) * mesesIniciales) : "",
    fecha: fechaLocalHoy(),
    periodoMes: preseleccion?.periodo ?? mesActualISO(),
    cantidadMeses: mesesIniciales,
    metodo: "Efectivo",
    estado: "PAGADO" as EstadoPago,
  });

  const [celular, setCelular] = useState(primerAlumno?.celular ?? "");
  const [tipoMensaje, setTipoMensaje] = useState<"pago" | "bienvenida">("pago");
  const [usuarioApp, setUsuarioApp] = useState(() => sugerirUsuarioAlumno(primerAlumno));
  const [passwordApp, setPasswordApp] = useState("");
  const [errorValidacion, setErrorValidacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const enviando = useRef(false);
  const cerrar = () => { if (!enviando.current && !consultando) onClose(); };
  const consultar = async () => {
    if (consultando) return;
    setConsultando(true);
    try {
      if (await onConsultarPagos()) onClose();
      else setErrorValidacion("No pudimos actualizar los pagos. El resultado sigue sin confirmar; no vuelvas a cobrar todavía.");
    } catch {
      setErrorValidacion("No pudimos actualizar los pagos. El resultado sigue sin confirmar; no vuelvas a cobrar todavía.");
    } finally { setConsultando(false); }
  };

  const alumnosFiltrados = alumnos.filter(
    (a) =>
      !busquedaAlumno.trim() ||
      a.nombre.toLowerCase().includes(busquedaAlumno.trim().toLowerCase()) ||
      (a.dni && a.dni.includes(busquedaAlumno.trim()))
  );
  const alumnoSeleccionado = alumnos.find((a) => a.id === form.alumnoId);
  const estadoCuentaSeleccionado = form.alumnoId ? getEstadoCuenta(form.alumnoId) : "AL_DIA";

  const [cambiandoAlumno, setCambiandoAlumno] = useState(!preseleccion);

  const mesActual = mesActualISO();
  const mesAnterior = sumarMesesPeriodo(mesActual, -1);

  const periodoInicioEfectivo = form.periodoMes || form.fecha.slice(0, 7);
  const periodoFinEfectivo =
    form.cantidadMeses > 1 && /^\d{4}-\d{2}$/.test(periodoInicioEfectivo)
      ? sumarMesesPeriodo(periodoInicioEfectivo, form.cantidadMeses - 1)
      : periodoInicioEfectivo;

  const pagoSolapado = useMemo(
    () =>
      verificarSolapamientoPeriodoPago(
        form.alumnoId,
        periodoInicioEfectivo,
        form.cantidadMeses,
        pagos
      ),
    [form.alumnoId, periodoInicioEfectivo, form.cantidadMeses, pagos]
  );

  const handleAlumnoChange = (nuevoId: string) => {
    const alumno = alumnos.find((a) => a.id === nuevoId);
    if (!alumno) {
      setForm((prev) => ({ ...prev, alumnoId: nuevoId }));
      return;
    }
    const infoPlan = obtenerPlanYPrecio(alumno);
    setForm((prev) => ({
      ...prev,
      alumnoId: nuevoId,
      plan: infoPlan.planNombre,
      monto: infoPlan.planPrecio,
      cantidadMeses: 1,
    }));
    setEsSeniaParcial(false);
    setMontoSenia("");
    setCelular(alumno.celular ?? "");
    setUsuarioApp(sugerirUsuarioAlumno(alumno));
    setErrorValidacion("");
  };

  const aplicarImputacionMoroso = (periodo: string, meses: number) => {
    const planObj = planes.find(
      (p) =>
        (alumnoSeleccionado?.planId && p.id === alumnoSeleccionado.planId) ||
        p.nombre.trim().toLowerCase() === form.plan.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      periodoMes: periodo,
      cantidadMeses: meses,
      monto: planObj && planObj.precio > 0 ? String(planObj.precio * meses) : prev.monto,
    }));
    setErrorValidacion("");
  };

  const handleCantidadMesesChange = (nuevosMeses: number) => {
    const planObj = planes.find(
      (p) =>
        (alumnoSeleccionado?.planId && p.id === alumnoSeleccionado.planId) ||
        p.nombre.trim().toLowerCase() === form.plan.trim().toLowerCase()
    );
    setForm((prev) => {
      let nuevoMonto = prev.monto;
      if (planObj && planObj.precio > 0) {
        const montoActual = Number(prev.monto);
        if (!prev.monto || montoActual === planObj.precio * prev.cantidadMeses) {
          nuevoMonto = String(planObj.precio * nuevosMeses);
        }
      }
      return {
        ...prev,
        cantidadMeses: nuevosMeses,
        monto: nuevoMonto,
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando.current || incierto) return;
    const montoNum = Number(form.monto);
    if (!form.alumnoId) {
      setErrorValidacion("Seleccioná un alumno");
      return;
    }
    if (isNaN(montoNum) || montoNum <= 0) {
      setErrorValidacion("El monto total de la cuota debe ser mayor a $0");
      return;
    }
    if (!form.fecha || !/^\d{4}-\d{2}-\d{2}$/.test(form.fecha)) {
      setErrorValidacion("Ingresá una fecha válida (YYYY-MM-DD)");
      return;
    }
    if (pagoSolapado) {
      setErrorValidacion(
        pagoSolapado.estado === "PARCIAL"
          ? `Este socio ya tiene una seña parcial en ${pagoSolapado.periodoMes}. Usá "Completar" en la tabla o anulala primero.`
          : `Este socio ya tiene acreditado el período ${pagoSolapado.periodoMes}. Si necesitás corregirlo, anulá primero el comprobante anterior.`
      );
      return;
    }

    let montoAbonadoNum: number | undefined = undefined;
    let estadoFinal: EstadoPago = form.estado;
    if (esSeniaParcial) {
      const seniaNum = Number(montoSenia);
      if (isNaN(seniaNum) || seniaNum <= 0 || seniaNum >= montoNum) {
        setErrorValidacion(
          "El importe de la seña parcial debe ser mayor a $0 y menor al valor total de la cuota."
        );
        return;
      }
      montoAbonadoNum = seniaNum;
      estadoFinal = "PARCIAL";
    }

    if (tipoMensaje === "bienvenida" && (!usuarioApp.trim() || !passwordApp.trim())) {
      setErrorValidacion(
        "Para Primera inscripción, completá el Usuario y generá una Contraseña segura."
      );
      return;
    }
    setErrorValidacion("");
    const planObj = planes.find(
      (p) =>
        (alumnoSeleccionado?.planId && p.id === alumnoSeleccionado.planId) ||
        p.nombre.trim().toLowerCase() === form.plan.trim().toLowerCase()
    );
    const incluyeCredenciales =
      tipoMensaje === "bienvenida" && usuarioApp.trim() && passwordApp.trim();

    enviando.current = true;
    setGuardando(true);
    try {
    const resultado = await onSubmit({
      ...form,
      estado: estadoFinal,
      planId: planObj?.id ?? alumnoSeleccionado?.planId,
      monto: montoNum,
      ...(montoAbonadoNum !== undefined ? { montoAbonado: montoAbonadoNum } : {}),
      periodoMes: periodoInicioEfectivo,
      cantidadMeses: form.cantidadMeses,
      ...(incluyeCredenciales
        ? {
            usuarioApp: usuarioApp.trim(),
            passwordApp: passwordApp.trim(),
          }
        : {}),
    });
    if (!resultado.ok) {
      setErrorValidacion(resultado.error);
      setIncierto(Boolean(resultado.esIncierto));
    }
    } catch {
      setErrorValidacion("No pudimos confirmar el resultado. Revisá los pagos antes de volver a cobrar.");
      setIncierto(true);
    } finally { enviando.current = false; setGuardando(false); }
  };

  const saldoSenia = Number(form.monto) - Number(montoSenia);
  const opcionesVigencia = OPCIONES_VIGENCIA_MESES.some((o) => o.value === form.cantidadMeses)
    ? OPCIONES_VIGENCIA_MESES
    : [...OPCIONES_VIGENCIA_MESES, { value: form.cantidadMeses, label: `${form.cantidadMeses} meses` }];
  const claseSegmento = (activo: boolean) =>
    `h-11 rounded-[10px] text-[15px] ${activo ? "bg-blue-600 font-bold text-white" : "font-semibold text-slate-300"}`;

  return (
    <div onClick={cerrar} className={claseFondoHoja}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-cobrar"
        onClick={(e) => e.stopPropagation()}
        className={claseHoja}
      >
        <div className="flex shrink-0 flex-col gap-1 px-5 pt-2.5">
          <span aria-hidden="true" className="h-[5px] w-11 self-center rounded-full bg-slate-700 md:hidden" />
          <div className="flex items-center justify-between">
            <h2 id="titulo-cobrar" className="text-[26px] font-extrabold uppercase text-white">Cobrar cuota</h2>
            <button type="button" onClick={cerrar} disabled={guardando || consultando} aria-label="Cerrar" className="flex size-11 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800 disabled:opacity-40">
              <X className="size-5" />
            </button>
          </div>
        </div>

        {alumnos.length === 0 ? (
          <div className="px-5 pb-8 pt-4 text-center">
            <p className="text-sm text-slate-400">
              Todavía no hay alumnos cargados. Agregá un alumno primero para poder registrarle un pago.
            </p>
            <Link href="/alumnos" className="mt-4 inline-flex h-11 items-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white hover:bg-blue-500">
              Ir a Alumnos
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-busy={guardando} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-4 pt-2">
            <fieldset disabled={guardando || incierto} className="flex min-w-0 flex-col gap-4 border-0">
              {alumnoSeleccionado && (
                <div className="flex items-center gap-3 rounded-[14px] bg-[#0E1B36] p-3">
                  <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1E3663] text-sm font-bold text-blue-200">
                    {inicialesDe(alumnoSeleccionado.nombre)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{alumnoSeleccionado.nombre}</p>
                    <p className="mt-0.5 truncate text-[13px] text-slate-400">
                      {form.plan || "Sin plan"}
                      <Separador />
                      {formatearMes(periodoInicioEfectivo)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCambiandoAlumno((v) => !v)}
                    aria-expanded={cambiandoAlumno}
                    className="h-11 shrink-0 rounded-lg border border-[#2A4677] px-2.5 text-[13px] font-semibold text-slate-300"
                  >
                    {cambiandoAlumno ? "Listo" : "Cambiar"}
                  </button>
                </div>
              )}

              {cambiandoAlumno && (
                <div className="flex flex-col gap-1.5">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      aria-label="Buscar alumno"
                      value={busquedaAlumno}
                      onChange={(e) => setBusquedaAlumno(e.target.value)}
                      placeholder="Buscar alumno por nombre o DNI..."
                      className={`${claseCampoHoja} pl-9`}
                    />
                  </div>
                  {alumnosFiltrados.length === 0 ? (
                    <p className="py-2 text-center text-[13px] text-slate-500">No se encontraron alumnos con ese nombre o DNI</p>
                  ) : (
                    <select
                      aria-label="Alumno"
                      value={form.alumnoId}
                      onChange={(e) => handleAlumnoChange(e.target.value)}
                      className="w-full cursor-pointer rounded-xl border border-[#2A4677] bg-[#0E1B36] px-3 py-2 text-[15px] text-slate-100 outline-none focus:border-blue-400"
                      required
                      size={Math.min(Math.max(alumnosFiltrados.length, 2), 5)}
                    >
                      {alumnosFiltrados.map((a) => (
                        <option key={a.id} value={a.id} className="py-1">
                          {a.nombre} {a.dni ? `(${a.dni})` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Asistente de imputación para socios MOROSOS */}
              {/* Si viene de la ficha, los meses ya se eligieron ahí */}
              {estadoCuentaSeleccionado === "MOROSO" && !(preseleccion?.periodo && preseleccion.alumnoId === form.alumnoId) && (
                <div className="flex flex-col gap-2 rounded-[14px] border border-amber-500/30 p-3">
                  <p className="flex items-center gap-1.5 text-[13px] font-semibold text-amber-400">
                    <AlertCircle className="size-3.5 shrink-0" />
                    Socio moroso: elegí cómo imputar este cobro
                  </p>
                  {[
                    { periodo: mesAnterior, meses: 1, texto: `Saldar solo el mes adeudado (${formatearMes(mesAnterior)})` },
                    { periodo: mesAnterior, meses: 2, texto: "Ponerse al día: deuda + mes actual (2 meses)" },
                    { periodo: mesActual, meses: 1, texto: `Reactivar desde el mes actual (${formatearMes(mesActual)})` },
                  ].map((o) => {
                    const activo = form.periodoMes === o.periodo && form.cantidadMeses === o.meses;
                    return (
                      <button
                        key={o.texto}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => aplicarImputacionMoroso(o.periodo, o.meses)}
                        className={`min-h-11 rounded-xl border px-3 py-1.5 text-left text-[13px] font-semibold ${
                          activo ? "border-amber-400 bg-amber-500/15 text-white" : "border-[#2A4677] text-slate-300"
                        }`}
                      >
                        {o.texto}
                      </button>
                    );
                  })}
                </div>
              )}

              <div role="radiogroup" aria-label="Tipo de pago" className="grid shrink-0 grid-cols-2 gap-1.5 rounded-xl bg-[#0E1B36] p-1">
                <button type="button" role="radio" aria-checked={!esSeniaParcial} onClick={() => setEsSeniaParcial(false)} className={claseSegmento(!esSeniaParcial)}>
                  Pago completo
                </button>
                <button type="button" role="radio" aria-checked={esSeniaParcial} onClick={() => setEsSeniaParcial(true)} className={claseSegmento(esSeniaParcial)}>
                  Seña parcial
                </button>
              </div>

              <div>
                <label htmlFor="monto-cobro" className="mb-1.5 block text-[13px] font-semibold text-slate-400">
                  {esSeniaParcial ? "Entrega hoy" : "Importe"}
                </label>
                <div className="flex h-16 items-center gap-2 rounded-[14px] border-2 border-blue-600 bg-[#0E1B36] px-4">
                  <span aria-hidden="true" className="font-display text-4xl font-bold text-slate-500">$</span>
                  {esSeniaParcial ? (
                    <input
                      id="monto-cobro"
                      aria-label="Importe entregado hoy"
                      type="number"
                      inputMode="numeric"
                      value={montoSenia}
                      onChange={(e) => setMontoSenia(e.target.value)}
                      className={claseMontoGrande}
                    />
                  ) : (
                    <input
                      id="monto-cobro"
                      aria-label="Monto"
                      type="number"
                      inputMode="numeric"
                      value={form.monto}
                      onChange={(e) => setForm({ ...form, monto: e.target.value })}
                      className={claseMontoGrande}
                      required
                    />
                  )}
                </div>
                {esSeniaParcial && Number(montoSenia) > 0 && saldoSenia > 0 && (
                  <p className="mt-2 text-sm text-amber-400">
                    Queda saldo de ${saldoSenia.toLocaleString("es-AR")}
                    <Separador />
                    aparece en “Para resolver”
                  </p>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-[13px] font-semibold text-slate-400">Medio de pago</p>
                <div role="radiogroup" aria-label="Medio de pago" className="grid grid-cols-3 gap-2">
                  {["Efectivo", "Transferencia", "Tarjeta"].map((metodo) => (
                    <button
                      key={metodo}
                      type="button"
                      role="radio"
                      aria-checked={form.metodo === metodo}
                      onClick={() => setForm({ ...form, metodo })}
                      className={`h-[52px] rounded-xl text-sm ${
                        form.metodo === metodo
                          ? "border-2 border-blue-400 bg-[#1E3663] font-bold text-white"
                          : "border border-[#2A4677] font-semibold text-slate-300"
                      }`}
                    >
                      {metodo}
                    </button>
                  ))}
                </div>
              </div>

              {pagoSolapado && (
                <p className="flex gap-2 text-[13px] font-semibold text-amber-400">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    Este socio ya registra un comprobante ({pagoSolapado.estado}) que cubre {pagoSolapado.periodoMes}. Para evitar cobros duplicados, elegí otro período o anulá el anterior.
                  </span>
                </p>
              )}

              {form.cantidadMeses > 1 && /^\d{4}-\d{2}$/.test(periodoInicioEfectivo) && (
                <p className="text-[13px] text-blue-300">
                  Cubre {form.cantidadMeses} meses: {formatearMes(periodoInicioEfectivo)} hasta {formatearMes(periodoFinEfectivo)} (próximo vencimiento: {calcularVencimientoCuota("AL_DIA", new Date(), periodoFinEfectivo)}).
                </p>
              )}

              <details className="group rounded-[14px] border border-[#2A4677]">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-semibold text-slate-300">
                  Más datos del cobro
                  <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
                </summary>
                <div className="flex flex-col gap-3 border-t border-[#2A4677] p-3">
                  <Field label="Plan">
                    <input aria-label="Plan" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} placeholder="Ej: Musculación" className={claseCampoHoja} />
                  </Field>
                  {esSeniaParcial && (
                    <Field label="Valor total cuota ($)">
                      <input aria-label="Monto" type="number" value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} className={claseCampoHoja} required />
                    </Field>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Fecha de pago">
                      <input
                        aria-label="Fecha"
                        type="date"
                        value={form.fecha}
                        onChange={(e) => {
                          const nuevaFecha = e.target.value;
                          setForm((prev) => ({ ...prev, fecha: nuevaFecha, periodoMes: prev.periodoMes || nuevaFecha.slice(0, 7) }));
                        }}
                        className={claseCampoHoja}
                      />
                    </Field>
                    <Field label="Mes que abona">
                      <input aria-label="Mes que abona" type="month" value={form.periodoMes} onChange={(e) => setForm({ ...form, periodoMes: e.target.value })} className={claseCampoHoja} required />
                    </Field>
                    <Field label="Vigencia">
                      <select aria-label="Vigencia / Meses" value={form.cantidadMeses} onChange={(e) => handleCantidadMesesChange(Number(e.target.value))} className={claseCampoHoja}>
                        {opcionesVigencia.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Estado">
                      <select
                        disabled={esSeniaParcial}
                        value={esSeniaParcial ? "PARCIAL" : form.estado}
                        onChange={(e) => setForm({ ...form, estado: e.target.value as EstadoPago })}
                        className={`${claseCampoHoja} disabled:opacity-60`}
                      >
                        <option value="PAGADO">Pagado</option>
                        {esSeniaParcial && <option value="PARCIAL">Seña parcial</option>}
                        <option value="PENDIENTE">Pendiente</option>
                        <option value="VENCIDO">Vencido</option>
                      </select>
                    </Field>
                  </div>
                  <SeccionNotificarWhatsapp
                    alumnoId={form.alumnoId}
                    alumnoNombre={alumnoSeleccionado?.nombre ?? ""}
                    plan={form.plan}
                    monto={esSeniaParcial && montoSenia ? montoSenia : form.monto}
                    cantidadMeses={form.cantidadMeses}
                    celular={celular}
                    onCelularChange={setCelular}
                    tipoMensaje={tipoMensaje}
                    onTipoMensajeChange={(nuevoTipo) => {
                      setTipoMensaje(nuevoTipo);
                      if (nuevoTipo === "bienvenida") {
                        if (!usuarioApp.trim() && alumnoSeleccionado) {
                          setUsuarioApp(sugerirUsuarioAlumno(alumnoSeleccionado));
                        }
                        if (!passwordApp.trim()) {
                          setPasswordApp(generarPassword());
                        }
                      }
                    }}
                    usuarioApp={usuarioApp}
                    onUsuarioAppChange={setUsuarioApp}
                    passwordApp={passwordApp}
                    onPasswordAppChange={setPasswordApp}
                    onAsignarCredenciales={onAsignarCredenciales}
                  />
                </div>
              </details>
            </fieldset>
            </div>

            <div className="flex shrink-0 flex-col gap-3 border-t border-[#2A4677] px-5 pb-6 pt-3">
              {errorValidacion && <p role="alert" className="text-[13px] font-semibold text-rose-400">{errorValidacion}</p>}
              <p className="text-[13px] text-slate-500">
                Cobra: {cobrador}
                <Separador />
                {form.fecha === fechaLocalHoy()
                  ? `Hoy ${new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`
                  : formatFechaAR(form.fecha)}
              </p>
              <button
                type="submit"
                disabled={guardando || incierto}
                className="min-h-14 rounded-[14px] bg-blue-600 px-3 text-[17px] font-bold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
              >
                {guardando ? "Registrando…" : esSeniaParcial ? "Guardar seña parcial" : "Guardar pago"}
              </button>
              {incierto && (
                <button type="button" disabled={consultando} onClick={consultar} className="min-h-11 rounded-xl border border-[#2A4677] px-3 text-sm font-semibold text-slate-100 disabled:opacity-60">
                  {consultando ? "Consultando…" : "Consultar pagos registrados"}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
