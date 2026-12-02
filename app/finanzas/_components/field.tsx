"use client";

export function soloNumerosLocal(valor: string) {
  return valor.replace(/[^0-9]/g, "");
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-slate-400 mb-1.5 block">
        {label}
      </span>
      {children}
    </label>
  );
}
