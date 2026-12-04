"use client";

const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function SelectorMes({
  value,
  onChange,
  disabled,
}: {
  value: string; // "YYYY-MM"
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [anioStr, mesStr] = value.split("-");
  const anioActual = new Date().getFullYear();
  const anios = Array.from({ length: 7 }, (_, i) => anioActual - 3 + i);

  return (
    <div
      className={`flex items-center h-11 rounded-full border border-slate-800 bg-slate-900 transition-opacity ${
        disabled ? "opacity-40" : ""
      }`}
    >
      <select
        disabled={disabled}
        aria-label="Seleccionar mes"
        value={Number(mesStr) - 1}
        onChange={(e) =>
          onChange(`${anioStr}-${String(Number(e.target.value) + 1).padStart(2, "0")}`)
        }
        className="h-full pl-4 pr-2 bg-transparent text-sm font-medium text-slate-200 outline-none cursor-pointer disabled:cursor-not-allowed appearance-none"
      >
        {NOMBRES_MESES.map((nombre, i) => (
          <option key={nombre} value={i} className="bg-slate-900 text-white">{nombre}</option>
        ))}
      </select>
      <div className="h-5 w-px bg-slate-700 shrink-0" />
      <select
        disabled={disabled}
        aria-label="Seleccionar año"
        value={anioStr}
        onChange={(e) => onChange(`${e.target.value}-${mesStr}`)}
        className="h-full pl-2 pr-4 bg-transparent text-sm font-medium text-slate-200 outline-none cursor-pointer disabled:cursor-not-allowed appearance-none"
      >
        {anios.map((a) => (
          <option key={a} value={a} className="bg-slate-900 text-white">{a}</option>
        ))}
      </select>
    </div>
  );
}
