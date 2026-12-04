"use client";

import { useState } from "react";
import { Landmark } from "lucide-react";
import { Field } from "./field";

export function ModalDatosCobro({
  aliasActual,
  titularActual,
  actualizadoPor,
  actualizadoEn,
  onCancel,
  onGuardar,
}: {
  aliasActual: string;
  titularActual: string;
  actualizadoPor?: string;
  actualizadoEn?: string;
  onCancel: () => void;
  onGuardar: (datos: { alias: string; titular: string }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [alias, setAlias] = useState(aliasActual);
  const [titular, setTitular] = useState(titularActual);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    const res = await onGuardar({ alias, titular });
    setGuardando(false);
    if (!res.ok) setError(res.error || "No se pudieron guardar los datos.");
  };

  const fechaCambio = actualizadoEn
    ? new Date(actualizadoEn).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })
    : null;

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-opacity duration-200"
    >
      <form
        onSubmit={guardar}
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 rounded-3xl shadow-2xl text-slate-100 border border-slate-800 w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4"
      >
        <div className="flex size-12 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400 border border-blue-500/30">
          <Landmark className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-white">Datos de cobro por transferencia</h2>
          <p className="mt-1 text-sm text-slate-400">
            Es lo que ven los alumnos en <strong className="text-slate-200">Mis cuotas</strong> y lo que se
            incluye en los recordatorios por WhatsApp. Si lo dejás vacío, se les indica abonar en recepción.
          </p>
        </div>

        <Field label="Alias o CBU/CVU">
          <input
            aria-label="Alias de transferencia"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="Escribí el alias o el CBU/CVU de la cuenta"
            autoComplete="off"
            className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 text-white text-sm font-mono"
          />
        </Field>
        <Field label="Titular de la cuenta (opcional)">
          <input
            aria-label="Titular de la cuenta"
            value={titular}
            onChange={(e) => setTitular(e.target.value)}
            placeholder="Nombre que aparece al transferir"
            autoComplete="off"
            className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 text-white text-sm"
          />
        </Field>

        {actualizadoPor && fechaCambio && (
          <p className="text-xs text-slate-500">
            Último cambio: {actualizadoPor} · {fechaCambio}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-rose-400">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-xl border border-slate-700 bg-slate-800/50 px-5 text-sm font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="h-11 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-colors disabled:opacity-60"
          >
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  );
}
