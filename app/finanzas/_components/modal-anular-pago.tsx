"use client";

import { useState } from "react";
import { formatearMes } from "@/lib/date-utils";
import { Pago, obtenerMontoRecaudadoPago } from "@/lib/types";
import { Separador } from "./separador";

const MOTIVO_OTRO = "Otro motivo";
const MOTIVOS_ANULACION_RAPIDOS = ["Cargado por error", "Monto incorrecto", "Socio equivocado", MOTIVO_OTRO];

const claseFondoHoja =
  "fixed inset-0 z-50 flex items-end justify-center bg-[#060D1F]/80 backdrop-blur-sm md:items-center md:p-4";
const claseHoja =
  "flex max-h-[92dvh] w-full min-w-0 flex-col rounded-t-3xl bg-[#13254A] text-slate-100 shadow-2xl md:max-h-[90vh] md:max-w-md md:rounded-3xl";

// ---------- Modal: Anulación auditada con motivo obligatorio ----------
export function ModalAnularPago({
  pago,
  nombreAlumno,
  onCancel,
  onConfirm,
}: {
  pago: Pago;
  nombreAlumno: string;
  onCancel: () => void;
  onConfirm: (motivo: string) => void;
}) {
  const [elegido, setElegido] = useState("");
  const [detalle, setDetalle] = useState("");
  const esOtro = elegido === MOTIVO_OTRO;
  const motivo = (esOtro ? detalle : elegido).trim();
  const motivoValido = motivo.length >= 4;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (motivoValido) onConfirm(motivo);
  };

  return (
    <div onClick={onCancel} className={claseFondoHoja}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-anular"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`${claseHoja} gap-4 overflow-y-auto px-5 pb-6 pt-2.5`}
      >
        <span aria-hidden="true" className="h-[5px] w-11 shrink-0 self-center rounded-full bg-slate-700 md:hidden" />
        <div>
          <h2 id="titulo-anular" className="text-[26px] font-extrabold uppercase leading-tight text-white">Anular comprobante</h2>
          <p className="mt-1.5 text-sm text-slate-400">No se borra: queda tachado en la caja, con tu nombre y el motivo.</p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[#0E1B36] p-3.5">
          <div className="min-w-0">
            <p className="truncate font-semibold text-white">{nombreAlumno}</p>
            <p className="mt-0.5 text-[13px] text-slate-400">
              {pago.plan}
              <Separador />
              {formatearMes(pago.periodoMes || pago.fecha.slice(0, 7))}
              <Separador />
              {pago.metodo}
            </p>
          </div>
          <span className="shrink-0 font-display text-[26px] font-bold text-white">
            ${obtenerMontoRecaudadoPago(pago).toLocaleString("es-AR")}
          </span>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-slate-400">Motivo (obligatorio)</p>
          <div role="radiogroup" aria-label="Motivo de anulación" className="flex flex-wrap gap-2">
            {MOTIVOS_ANULACION_RAPIDOS.map((opcion) => (
              <button
                key={opcion}
                type="button"
                role="radio"
                aria-checked={elegido === opcion}
                onClick={() => setElegido(opcion)}
                className={`h-11 rounded-full px-4 text-sm ${
                  elegido === opcion
                    ? "border-2 border-[#FF8A80] bg-[#FF8A80]/15 font-bold text-white"
                    : "border border-[#2A4677] font-semibold text-slate-300"
                }`}
              >
                {opcion}
              </button>
            ))}
          </div>
          {esOtro && (
            <label className="mt-3 block text-[13px] font-semibold text-slate-400">
              Contanos qué pasó
              <textarea
                rows={2}
                autoFocus
                value={detalle}
                onChange={(e) => setDetalle(e.target.value)}
                className="mt-1.5 block w-full resize-none rounded-xl border border-[#2A4677] bg-[#0E1B36] p-3 text-[15px] font-normal text-slate-100 outline-none focus:border-blue-400"
              />
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onCancel} className="h-[54px] rounded-[14px] border border-[#2A4677] text-base font-semibold text-slate-100">
            Volver
          </button>
          <button type="submit" disabled={!motivoValido} className="h-[54px] rounded-[14px] bg-[#C4362F] text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
            Anular
          </button>
        </div>
      </form>
    </div>
  );
}
