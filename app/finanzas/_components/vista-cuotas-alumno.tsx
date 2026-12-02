"use client";

import { useState } from "react";
import { AlertCircle, Clock, Check } from "lucide-react";
import Link from "next/link";
import { useAppData } from "@/lib/store";
import { formatFechaAR, formatearMes, calcularVencimientoCuota } from "@/lib/date-utils";
import { CONTACTO_ATLAS } from "@/lib/constants";
import {
  Pago,
  ESTADO_PAGO_STYLES,
  UsuarioSesion,
  obtenerMaxPeriodoCubiertoAlumno,
  obtenerMontoRecaudadoPago,
  obtenerSaldoPendientePago,
} from "@/lib/types";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { Separador } from "./separador";

const ESTADO_STYLES = ESTADO_PAGO_STYLES;

// ---------- Vista dedicada para el Alumno (Mis Cuotas) ----------
export function VistaCuotasAlumno({ usuario }: { usuario: UsuarioSesion }) {
  const { alumnos, getPagosDeAlumno, getEstadoCuenta, planes, datosCobro } = useAppData();
  const [copiado, setCopiado] = useState(false);

  const alumno = usuario.alumnoId ? alumnos.find((a) => a.id === usuario.alumnoId) : undefined;

  if (!alumno) {
    return (
      <div className="mx-auto max-w-[800px] px-5 py-16 text-center">
        <div className="mx-auto size-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-4">
          <AlertCircle className="size-8" />
        </div>
        <h1 className="text-4xl font-black text-white">Ficha de alumno no vinculada</h1>
        <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
          Tu usuario ({usuario.email}) no tiene una ficha de socio activa asociada en el gimnasio.
          Por favor consultá en recepción para que vinculen tu cuenta.
        </p>
        <Link href="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-500 transition-colors">
          Volver al inicio
        </Link>
      </div>
    );
  }

  const misPagos = getPagosDeAlumno(alumno.id).filter((p) => p.estado !== "ANULADO");
  const estadoCuenta = getEstadoCuenta(alumno.id);
  const maxPeriodoCubierto = obtenerMaxPeriodoCubiertoAlumno(misPagos);

  const ultimoPago = misPagos[0];
  const planEncontrado = planes.find(
    (p) => p.id === alumno.planId || p.nombre.toLowerCase() === alumno.plan.toLowerCase()
  );
  const planMonto = planEncontrado ? planEncontrado.precio : (ultimoPago ? ultimoPago.monto : 15000);

  const copiarAlias = () => {
    if (!datosCobro.alias) return;
    navigator.clipboard.writeText(datosCobro.alias).catch(() => {});
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const heroe = {
    AL_DIA: {
      caja: "border-[#2E6B57] bg-[#0F3B2B]",
      texto: "text-[#C8F5DD]",
      Icono: Check,
      icono: "text-[#5BE3A0]",
      estado: "Estás al día",
      titulo: maxPeriodoCubierto
        ? `${formatearMes(maxPeriodoCubierto).replace(` de ${new Date().getFullYear()}`, "")} pagado`
        : "Acceso habilitado",
    },
    PENDIENTE: {
      caja: "border-amber-500/40 bg-amber-500/10",
      texto: "text-amber-300",
      Icono: Clock,
      icono: "text-amber-400",
      estado: "Tenés un pago pendiente",
      titulo: "Cuota pendiente",
    },
    MOROSO: {
      caja: "border-rose-400/40 bg-rose-500/10",
      texto: "text-rose-300",
      Icono: AlertCircle,
      icono: "text-rose-400",
      estado: "Regularizá para seguir entrenando",
      titulo: "Cuota vencida",
    },
    INACTIVO: {
      caja: "border-slate-700 bg-[#162A50]",
      texto: "text-slate-300",
      Icono: AlertCircle,
      icono: "text-slate-400",
      estado: "Acercate a recepción",
      titulo: "Membresía inactiva",
    },
  }[estadoCuenta];
  const etiquetaPago = (pago: Pago) =>
    ({ PAGADO: "Pagado", PARCIAL: "Seña", PENDIENTE: "Pendiente", VENCIDO: "Vencido", ANULADO: "Anulado" })[pago.estado];
  const IconoPago = (pago: Pago) => (pago.estado === "PAGADO" ? Check : pago.estado === "VENCIDO" ? AlertCircle : Clock);

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-3.5 px-5 pb-28 pt-[22px] md:gap-5 md:pb-16 md:pt-12">
      <h1 className="text-[34px] font-extrabold uppercase leading-[.95] text-white md:text-[40px]">Mis cuotas</h1>

      <section aria-labelledby="estado-cuota" className={`flex flex-col gap-1.5 rounded-[18px] border p-[18px] ${heroe.caja}`}>
        <h2 id="estado-cuota" className={`flex items-center gap-2 text-sm font-bold ${heroe.texto}`}>
          <heroe.Icono className={`size-[18px] ${heroe.icono}`} aria-hidden="true" />
          {heroe.estado}
        </h2>
        <p className="font-display text-[34px] font-extrabold uppercase leading-none text-white">{heroe.titulo}</p>
        <p className={`text-sm ${heroe.texto}`}>
          Próximo vencimiento: {calcularVencimientoCuota(estadoCuenta, new Date(), maxPeriodoCubierto)}
          <Separador />
          se abona del 1 al 10
        </p>
      </section>

      <section aria-label="Mi plan" className="rounded-2xl bg-[#162A50] px-4 py-1">
        <div className="flex justify-between gap-4 border-b border-[#22396A] py-3 text-[15px]">
          <span className="text-slate-400">Mi plan</span>
          <span className="text-right text-slate-100">{alumno.plan || "Musculación"}</span>
        </div>
        <div className="flex items-center justify-between gap-4 py-3 text-[15px]">
          <span className="text-slate-400">Valor</span>
          <span className="font-display text-xl font-bold text-slate-100">${planMonto.toLocaleString("es-AR")} / mes</span>
        </div>
      </section>

      <section aria-labelledby="como-pagar" className="flex flex-col gap-3 rounded-2xl bg-[#162A50] p-4">
        <h2 id="como-pagar" className="text-[17px] font-bold text-white">Cómo pagar</h2>
        {datosCobro.alias ? (
          <div className="flex items-center gap-3 rounded-xl bg-[#0E1B36] p-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-slate-400">
                Transferencia o Mercado Pago
                <Separador />
                Alias
              </p>
              <p className="mt-0.5 break-words font-bold text-white">{datosCobro.alias}</p>
              {datosCobro.titular && <p className="mt-0.5 text-[13px] text-slate-500">Titular: {datosCobro.titular}</p>}
            </div>
            <button type="button" onClick={copiarAlias} className="h-11 shrink-0 rounded-[10px] bg-blue-600 px-3.5 text-sm font-bold text-white hover:bg-blue-500">
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
        ) : null}
        <p className="text-sm text-slate-400">
          {datosCobro.alias
            ? "También podés abonar en recepción, en efectivo o con tarjeta."
            : "Abonás en recepción, en efectivo, con transferencia o con tarjeta."}
        </p>
        <a
          href={`${CONTACTO_ATLAS.whatsappUrl}?text=${encodeURIComponent(
            `Hola! Soy ${alumno.nombre || "alumno"}, les adjunto mi comprobante de pago de la cuota.`
          )}`}
          target="atlas_whatsapp_tab"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#2A4677] px-3 text-sm font-semibold text-slate-100 hover:bg-slate-900"
        >
          <WhatsAppIcon className="size-[18px] fill-current" />
          Enviar comprobante por WhatsApp
        </a>
      </section>

      <section aria-labelledby="historial-cuotas" className="rounded-2xl bg-[#162A50] px-4 py-1.5">
        <h2 id="historial-cuotas" className="pb-1.5 pt-2.5 text-[17px] font-bold text-white">Historial</h2>
        {misPagos.length === 0 ? (
          <p className="border-t border-[#22396A] py-6 text-center text-sm text-slate-500">No tenés pagos registrados en el sistema todavía.</p>
        ) : (
          <ul>
            {misPagos.map((pago) => {
              const esParcial = pago.estado === "PARCIAL";
              const Icono = IconoPago(pago);
              return (
                <li key={pago.id} className="flex items-center gap-2.5 border-t border-[#22396A] py-[11px] text-[15px]">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white">
                      {formatearMes(pago.periodoMes || pago.fecha.slice(0, 7)).replace(` de ${new Date().getFullYear()}`, "")}
                      {(pago.cantidadMeses ?? 1) > 1 && <span className="ml-1 font-normal text-slate-500">({pago.cantidadMeses} meses)</span>}
                    </p>
                    <p className="text-[13px] text-slate-500">
                      {formatFechaAR(pago.fecha)}
                      <Separador />
                      {pago.metodo}
                    </p>
                    {esParcial && <p className="text-[13px] text-amber-400">Resta ${obtenerSaldoPendientePago(pago).toLocaleString("es-AR")}</p>}
                  </div>
                  <span className="tabular-nums text-slate-100">${(esParcial ? obtenerMontoRecaudadoPago(pago) : pago.monto).toLocaleString("es-AR")}</span>
                  <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-semibold ${ESTADO_STYLES[pago.estado]}`}>
                    <Icono className="size-3.5" aria-hidden="true" />
                    {etiquetaPago(pago)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
