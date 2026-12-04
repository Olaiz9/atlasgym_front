"use client";

import { useState } from "react";
import { MessageCircle, Copy, Check } from "lucide-react";
import { construirLinkWhatsapp } from "@/lib/validators";
import { Field, soloNumerosLocal } from "./field";
import { mensajePagoTemplate, mensajeBienvenidaTemplate, generarPassword } from "./mensajes-pago";

// ---------- Subcomponente: Notificación por WhatsApp ----------
export function SeccionNotificarWhatsapp({
  alumnoId,
  alumnoNombre,
  plan,
  monto,
  cantidadMeses,
  celular,
  onCelularChange,
  tipoMensaje,
  onTipoMensajeChange,
  usuarioApp,
  onUsuarioAppChange,
  passwordApp,
  onPasswordAppChange,
  onAsignarCredenciales,
}: {
  alumnoId: string;
  alumnoNombre: string;
  plan: string;
  monto: string;
  cantidadMeses: number;
  celular: string;
  onCelularChange: (cel: string) => void;
  tipoMensaje: "pago" | "bienvenida";
  onTipoMensajeChange: (tipo: "pago" | "bienvenida") => void;
  usuarioApp: string;
  onUsuarioAppChange: (u: string) => void;
  passwordApp: string;
  onPasswordAppChange: (p: string) => void;
  onAsignarCredenciales: (alumnoId: string, usuario: string, password: string) => Promise<void>;
}) {
  const [mensaje, setMensaje] = useState("");
  const [credencialesGuardadas, setCredencialesGuardadas] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const copiarMensaje = async () => {
    if (!mensaje.trim()) return;
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {}
  };

  const generarMensaje = () => {
    const texto =
      tipoMensaje === "pago"
        ? mensajePagoTemplate(alumnoNombre, plan, monto, cantidadMeses)
        : mensajeBienvenidaTemplate(alumnoNombre, usuarioApp, passwordApp);
    setMensaje(texto);
    if (tipoMensaje === "bienvenida" && alumnoId && usuarioApp.trim() && passwordApp.trim()) {
      onAsignarCredenciales(alumnoId, usuarioApp.trim(), passwordApp.trim())
        .then(() => setCredencialesGuardadas(true))
        .catch(() => {});
    }
  };

  const puedeEnviar = celular.replace(/\D/g, "").length >= 10 && mensaje.trim().length > 0;

  const enviarWhatsapp = () => {
    if (!puedeEnviar) return;
    if (tipoMensaje === "bienvenida" && alumnoId && usuarioApp.trim() && passwordApp.trim()) {
      onAsignarCredenciales(alumnoId, usuarioApp.trim(), passwordApp.trim())
        .then(() => setCredencialesGuardadas(true))
        .catch(() => {});
    }
    try {
      navigator.clipboard.writeText(mensaje).catch(() => {});
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {}
    const url = construirLinkWhatsapp(celular, mensaje, "app");
    const ventana = window.open(url, "atlas_whatsapp_tab");
    if (ventana) ventana.focus();
  };

  return (
    <div className="border-t border-slate-800/80 pt-4 mt-2 space-y-4">
      <p className="text-sm font-bold text-slate-300 flex items-center gap-2">
        <MessageCircle className="w-4 h-4 text-emerald-400" />
        Notificar por WhatsApp (opcional)
      </p>

      <Field label="Celular del alumno">
        <input
          aria-label="Celular del alumno"
          type="tel"
          inputMode="numeric"
          value={celular}
          onChange={(e) => onCelularChange(soloNumerosLocal(e.target.value).slice(0, 13))}
          maxLength={13}
          className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm"
          placeholder="Ej. 2611234567 o 5492611234567"
        />
      </Field>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onTipoMensajeChange("pago")}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-[color,background-color] duration-200 ${
            tipoMensaje === "pago"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-slate-800/60 border border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Confirmación de pago
        </button>
        <button
          type="button"
          onClick={() => onTipoMensajeChange("bienvenida")}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-[color,background-color] duration-200 ${
            tipoMensaje === "bienvenida"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-slate-800/60 border border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:text-white"
          }`}
        >
          Primera inscripción
        </button>
      </div>

      {tipoMensaje === "bienvenida" && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Usuario">
              <input
                aria-label="Usuario"
                value={usuarioApp}
                onChange={(e) => {
                  onUsuarioAppChange(e.target.value);
                  setCredencialesGuardadas(false);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm"
                placeholder="Ej. lucia910"
              />
            </Field>
            <Field label="Contraseña">
              <div className="flex gap-1.5">
                <input
                  aria-label="Contraseña"
                  value={passwordApp}
                  onChange={(e) => {
                    onPasswordAppChange(e.target.value);
                    setCredencialesGuardadas(false);
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm font-mono"
                  placeholder="Generala"
                />
                <button
                  type="button"
                  onClick={() => {
                    onPasswordAppChange(generarPassword());
                    setCredencialesGuardadas(false);
                  }}
                  className="px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-700 hover:text-white transition-colors active:scale-95 shrink-0"
                >
                  Generar
                </button>
              </div>
            </Field>
          </div>
          <p className="text-xs text-slate-400">
            {credencialesGuardadas ? (
              <span className="text-emerald-400 font-semibold">
                ✓ Credenciales activadas en el sistema para el ingreso del alumno.
              </span>
            ) : (
              "Al guardar el pago o generar el mensaje, se activará esta cuenta para el portal del alumno."
            )}
          </p>
        </div>
      )}

      <Field label="Mensaje">
        <textarea
          aria-label="Mensaje"
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          rows={4}
          className="w-full px-3.5 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 text-white placeholder-slate-500 text-sm resize-none"
          placeholder="Generá el mensaje o escribí uno propio..."
        />
      </Field>

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={generarMensaje}
          className="py-2.5 px-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-300 text-xs font-semibold hover:bg-slate-800 hover:text-white transition-[color,background-color] duration-200 active:scale-95 cursor-pointer"
        >
          Generar mensaje
        </button>
        <button
          type="button"
          onClick={copiarMensaje}
          disabled={!mensaje.trim()}
          className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 text-xs font-semibold hover:bg-slate-700 hover:text-white transition-[color,background-color] duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          title="Copiar texto para pegar si ya tenés WhatsApp Web abierto"
        >
          {copiado ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiado ? "¡Copiado!" : "Copiar texto"}</span>
        </button>
        <button
          type="button"
          onClick={enviarWhatsapp}
          disabled={!puedeEnviar}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 transition-[color,background-color] duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-emerald-950/20 cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          Enviar por WhatsApp
        </button>
      </div>
    </div>
  );
}
