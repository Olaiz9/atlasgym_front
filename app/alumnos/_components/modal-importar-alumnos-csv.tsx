'use client'

import { useState, useMemo } from "react";
import { Download, X, FileSpreadsheet, CheckCircle2, AlertTriangle } from "lucide-react";
import { RespuestaImportacionMasivaDto } from "@/lib/api-client";
import { ORDEN_ESTADOS_REVISION, resumirRevisionImportacion } from "@/lib/importacion-revision";
import { PLANTILLA_CSV_DIA_CERO, decodificarArchivoCsv, parsearCsvPadronAlumnos, FilaImportacionAlumno } from "@/lib/csv-import";
import { ESTADO_CUENTA_LABEL, ESTADO_CUENTA_STYLES } from "@/lib/types";



// ---------- Modal: Importador Masivo CSV ("Día Cero") ----------
export function ModalImportarAlumnosCsv({
  onClose,
  onSimular,
  onImportar,
}: {
  onClose: () => void;
  /** Simulacro en el servidor: devuelve cómo quedaría el padrón sin guardar nada, o null si falló. */
  onSimular: (filas: FilaImportacionAlumno[]) => Promise<RespuestaImportacionMasivaDto | null>;
  /** Devuelve las advertencias del servidor si la importación salió bien, o null si falló. */
  onImportar: (filas: FilaImportacionAlumno[]) => Promise<string[] | null>;
}) {
  const [textoCsv, setTextoCsv] = useState("");
  const [importando, setImportando] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [advertenciasServidor, setAdvertenciasServidor] = useState<string[] | null>(null);
  // Simulacro de la planilla actual. Si cambia el texto, hay que volver a revisar antes de importar.
  const [simulacro, setSimulacro] = useState<RespuestaImportacionMasivaDto | null>(null);

  const resultado = useMemo(
    () => (textoCsv.trim() ? parsearCsvPadronAlumnos(textoCsv) : null),
    [textoCsv]
  );
  const revision = useMemo(
    () => (simulacro ? resumirRevisionImportacion(simulacro) : null),
    [simulacro]
  );

  const cambiarTexto = (texto: string) => {
    setTextoCsv(texto);
    setSimulacro(null);
  };

  const descargarPlantilla = () => {
    const blob = new Blob(["\uFEFF" + PLANTILLA_CSV_DIA_CERO], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla_dia_cero_atlas_gym.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleArchivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (!(reader.result instanceof ArrayBuffer)) return;
      // Leemos bytes (no texto) para detectar si Excel lo guardó en Windows-1252 o si es un .xlsx
      const decodificado = decodificarArchivoCsv(new Uint8Array(reader.result));
      if (decodificado.ok) {
        setErrorArchivo(null);
        cambiarTexto(decodificado.texto);
      } else {
        setErrorArchivo(decodificado.error);
        cambiarTexto("");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const revisarPlanilla = async () => {
    if (!resultado || resultado.filasValidas.length === 0) return;
    setRevisando(true);
    try {
      setSimulacro(await onSimular(resultado.filasValidas));
    } finally {
      setRevisando(false);
    }
  };

  const ejecutarImportacion = async () => {
    if (!resultado || resultado.filasValidas.length === 0 || !simulacro) return;
    setImportando(true);
    try {
      const advertencias = await onImportar(resultado.filasValidas);
      if (advertencias && advertencias.length > 0) {
        setAdvertenciasServidor(advertencias);
      }
    } finally {
      setImportando(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 rounded-3xl shadow-2xl text-slate-100 border border-slate-800 w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400 border border-blue-500/30">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-3xl font-black text-white">
                Importar padrón de socios (CSV / Excel)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Cargá cientos de socios de una sola vez con su plan y último mes abonado. Su clave inicial será su DNI.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-white rounded-full p-1.5 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-slate-950/70 border border-slate-800 p-4">
          <div className="text-xs text-slate-300 space-y-0.5">
            <p className="font-bold text-white">Columnas soportadas (separadas por ; o ,):</p>
            <p className="text-slate-400">
              <strong>Nombre</strong> y <strong>DNI</strong> (obligatorias) · Celular · Email · Plan ·{" "}
              <strong>Ultimo_Mes_Pago</strong> (ej: <code className="text-blue-400">2026-10</code> o{" "}
              <code className="text-blue-400">10/2026</code>)
            </p>
          </div>
          <button
            type="button"
            onClick={descargarPlantilla}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-blue-300 border border-slate-700 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar plantilla
          </button>
        </div>

        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-400 mb-1.5 block">
              1. Seleccioná tu archivo .CSV exportado de Excel o Google Sheets
            </span>
            <input
              type="file"
              accept=".csv,.txt,text/csv"
              onChange={handleArchivo}
              className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500 cursor-pointer bg-slate-950/60 border border-slate-800 rounded-xl p-2"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold text-slate-400 mb-1.5 block">
              O pegá directamente las filas acá:
            </span>
            <textarea
              rows={4}
              value={textoCsv}
              onChange={(e) => cambiarTexto(e.target.value)}
              placeholder={"Nombre;DNI;Celular;Plan;Ultimo_Mes_Pago\nCamila Sosa;42111222;1144556677;Pase Libre;2026-10"}
              className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl outline-none focus:border-blue-500 text-xs font-mono text-slate-200 placeholder-slate-600"
            />
          </label>
        </div>

        {resultado && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {resultado.filasValidas.length} socio(s) válidos listos para importar
              </span>
              {resultado.erroresFila.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                  {resultado.erroresFila.length} fila(s) con observaciones
                </span>
              )}
            </div>

            {resultado.erroresFila.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 space-y-1 max-h-28 overflow-y-auto">
                {resultado.erroresFila.map((err, idx) => (
                  <p key={idx}>• {err}</p>
                ))}
              </div>
            )}

            {resultado.filasValidas.length > 0 && (
              <div className="rounded-xl border border-slate-800 overflow-x-auto max-h-52">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-950 text-slate-400 text-left border-b border-slate-800">
                      <th className="px-3 py-2 font-bold">Nombre</th>
                      <th className="px-3 py-2 font-bold">DNI</th>
                      <th className="px-3 py-2 font-bold">Celular</th>
                      <th className="px-3 py-2 font-bold">Plan</th>
                      <th className="px-3 py-2 font-bold">Últ. mes pago</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.filasValidas.slice(0, 8).map((f, idx) => (
                      <tr key={idx} className="border-b border-slate-800/60 last:border-0">
                        <td className="px-3 py-2 font-semibold text-white">{f.nombre}</td>
                        <td className="px-3 py-2 font-mono text-slate-300">{f.dni}</td>
                        <td className="px-3 py-2 text-slate-400">{f.celular || "-"}</td>
                        <td className="px-3 py-2 text-slate-300">{f.planNombre || "Por defecto"}</td>
                        <td className="px-3 py-2 font-mono text-emerald-400">
                          {f.ultimoPeriodoPago || "Sin pago previo"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {resultado.filasValidas.length > 8 && (
                  <p className="px-3 py-2 text-xs text-slate-500 bg-slate-950/50">
                    + {resultado.filasValidas.length - 8} socio(s) adicionales en el lote.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {simulacro && revision && !advertenciasServidor && (
          <section
            aria-label="Revisión antes de importar"
            className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-4 space-y-3 text-xs"
          >
            <div>
              <p className="text-sm font-bold text-white">Así quedaría el padrón</p>
              <p className="text-slate-400">
                Es un simulacro con las reglas reales de cobro: todavía no se guardó nada.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700 font-bold">
                {simulacro.creados} nuevos
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700 font-bold">
                {simulacro.actualizados} ya existían
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700 font-bold">
                {simulacro.pagosInicialesRegistrados} cuotas cargadas
              </span>
              {simulacro.omitidos > 0 && (
                <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                  {simulacro.omitidos} filas omitidas
                </span>
              )}
            </div>

            {revision.conEstados && (
              <div className="flex flex-wrap gap-2" aria-label="Estado de cuenta con que quedan">
                {ORDEN_ESTADOS_REVISION.map((estado) => (
                  <span
                    key={estado}
                    className={`px-3 py-1 rounded-full font-bold ${ESTADO_CUENTA_STYLES[estado]}`}
                  >
                    {ESTADO_CUENTA_LABEL[estado]}: {revision.porEstado[estado]}
                  </span>
                ))}
              </div>
            )}

            {revision.morosos.length > 0 && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 space-y-2">
                <p className="flex items-start gap-2 text-rose-100">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-rose-400" />
                  <span>
                    <strong>{revision.morosos.length} socio(s) quedarían morosos.</strong> Revisalos con
                    los titulares: si alguno pagó, corregí su Ultimo_Mes_Pago en el Excel y volvé a revisar.
                  </span>
                </p>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-rose-500/20">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-rose-200/80 bg-slate-950/60">
                        <th className="px-3 py-1.5 font-bold">Fila</th>
                        <th className="px-3 py-1.5 font-bold">Nombre</th>
                        <th className="px-3 py-1.5 font-bold">DNI</th>
                      </tr>
                    </thead>
                    <tbody>
                      {revision.morosos.map((s) => (
                        <tr key={s.dni} className="border-t border-rose-500/10">
                          <td className="px-3 py-1.5 font-mono text-rose-200">{s.fila}</td>
                          <td className="px-3 py-1.5 font-semibold text-white">{s.nombre}</td>
                          <td className="px-3 py-1.5 font-mono text-slate-300">{s.dni}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {simulacro.advertencias.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-amber-200 space-y-1 max-h-40 overflow-y-auto">
                <p className="font-bold text-amber-100">Avisos ({simulacro.advertencias.length}):</p>
                {simulacro.advertencias.map((adv, idx) => (
                  <p key={idx}>• {adv}</p>
                ))}
              </div>
            )}
          </section>
        )}

        {errorArchivo && (
          <div role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
            {errorArchivo}
          </div>
        )}

        {advertenciasServidor && (
          <div role="status" className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 space-y-1 max-h-48 overflow-y-auto">
            <p className="font-bold text-amber-100">
              La importación se completó, pero revisá estos {advertenciasServidor.length} aviso(s):
            </p>
            {advertenciasServidor.map((adv, idx) => (
              <p key={idx}>• {adv}</p>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-xl border border-slate-700 bg-slate-800/50 px-5 text-sm font-bold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            {advertenciasServidor ? "Cerrar" : "Cancelar"}
          </button>
          {simulacro ? (
            <button
              type="button"
              disabled={!resultado || resultado.filasValidas.length === 0 || importando || advertenciasServidor !== null}
              onClick={ejecutarImportacion}
              className="h-11 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {importando
                ? "Importando padrón..."
                : `Confirmar importación (${resultado?.filasValidas.length ?? 0})`}
            </button>
          ) : (
            <button
              type="button"
              disabled={!resultado || resultado.filasValidas.length === 0 || revisando || advertenciasServidor !== null}
              onClick={revisarPlanilla}
              className="h-11 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {revisando
                ? "Revisando planilla..."
                : `Revisar ${resultado?.filasValidas.length ?? 0} socio(s)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
