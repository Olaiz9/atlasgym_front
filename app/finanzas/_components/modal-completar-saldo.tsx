"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Pago, obtenerMontoRecaudadoPago, obtenerSaldoPendientePago } from "@/lib/types";
import { Field } from "./field";

// ---------- Modal: Completar saldo de seña parcial ----------
export function ModalCompletarSaldo({
  pago,
  nombreAlumno,
  onCancel,
  onConfirm,
}: {
  pago: Pago;
  nombreAlumno: string;
  onCancel: () => void;
  onConfirm: (metodo: string) => void;
}) {
  const [metodo, setMetodo] = useState(pago.metodo || "Efectivo");
  const abonado = obtenerMontoRecaudadoPago(pago);
  const saldo = obtenerSaldoPendientePago(pago);

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 rounded-3xl shadow-2xl text-slate-100 border border-slate-800 w-full max-w-sm p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4"
      >
        <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-white">Completar saldo pendiente</h2>
          <p className="mt-1 text-sm text-slate-400">
            <span className="font-semibold text-white">{nombreAlumno}</span> dejó una seña de{" "}
            <strong className="text-slate-200">${abonado.toLocaleString("es-AR")}</strong>. Resta cobrar{" "}
            <strong className="text-emerald-400">${saldo.toLocaleString("es-AR")}</strong> para acreditar la cuota de{" "}
            <strong>{pago.periodoMes || pago.fecha.slice(0, 7)}</strong> como <strong>PAGADA</strong>.
          </p>
        </div>

        <Field label="Medio de pago del saldo restante">
          <select
            aria-label="Medio de pago del saldo"
            value={metodo}
            onChange={(e) => setMetodo(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 text-white text-sm"
          >
            <option className="bg-slate-900 text-white">Efectivo</option>
            <option className="bg-slate-900 text-white">Transferencia</option>
            <option className="bg-slate-900 text-white">Tarjeta</option>
          </select>
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-xl border border-slate-700 bg-slate-800/50 px-5 text-sm font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(metodo)}
            className="h-11 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 transition-colors"
          >
            Acreditar ${saldo.toLocaleString("es-AR")}
          </button>
        </div>
      </div>
    </div>
  );
}
