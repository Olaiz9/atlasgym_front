'use client'

import { useState, useMemo, useEffect } from "react";
import { Dumbbell, Plus, Search, Pencil, Download, Upload, UserX } from "lucide-react";
import Link from "next/link";
import { useAppData } from "@/lib/store";
import { calcularDiasDesde, fechaLocalHoy, formatDiasIngreso } from "@/lib/date-utils";
import { extraerLimiteDiasSemana, filtrarAsistenciasActivas } from "@/lib/asistencia-utils";
import { coincideBusqueda } from "@/lib/utils";
import { ModalNuevoAlumno } from "@/components/modal-nuevo-alumno";
import { ModalEditarAlumno } from "@/components/modal-editar-alumno";
import { ModalConfirmarBaja } from "@/components/modal-confirmar-baja";
import { AccesoRestringido } from "@/components/acceso-restringido";
import { EstadoCuentaEtiqueta } from "@/components/estado-cuenta-etiqueta";
import { WhatsAppIcon } from "@/components/icons/brand-icons";
import { useToast } from "@/components/ui/toast";
import { useDebounce } from "@/lib/use-debounce";
import { descargarCSV } from "@/lib/export-utils";
import { apiSimularImportacionAlumnos } from "@/lib/api-client";
import { construirUrlWaMe, mensajeCredencialesBienvenidaWhatsapp, mensajeRecordatorioCuotaWhatsapp, tieneCelularWhatsappValido } from "@/lib/whatsapp-utils";
import { Alumno, EstadoCuenta, ESTADO_CUENTA_LABEL, mesesAdeudados, RegistroAsistencia, saldosDeSeniaPorAlumno } from "@/lib/types";
import { Avatar } from './_components/avatar';
import { ModalImportarAlumnosCsv } from './_components/modal-importar-alumnos-csv';


type FiltroAlumnos = EstadoCuenta | "TODOS" | "SENIA";
type AlumnoConEstado = Alumno & { estadoCuenta: EstadoCuenta };

const claseIcono =
  "flex size-11 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white";
const claseReactivar =
  "h-11 shrink-0 rounded-xl border border-[#2A4677] px-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800";

function Separador() {
  return <span aria-hidden="true" className="mx-1.5 text-slate-600">|</span>;
}

export default function AlumnosPage() {
  const {
    alumnos,
    actualizarAlumno,
    eliminarAlumno,
    importarAlumnosMasivo,
    getEstadoCuenta,
    pagos,
    asistencias,
    planes,
    usuarioActual,
    datosCobro,
  } = useAppData();
  const { toast } = useToast();

  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroAlumnos>("TODOS");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalImportarAbierto, setModalImportarAbierto] = useState(false);
  const [alumnoAEditar, setAlumnoAEditar] = useState<Alumno | null>(null);
  const [alumnoAEliminar, setAlumnoAEliminar] = useState<Alumno | null>(null);

  const alumnosConEstado = useMemo(
    () => alumnos.map((a) => ({ ...a, estadoCuenta: getEstadoCuenta(a.id) })),
    [alumnos, getEstadoCuenta]
  );

  const saldosSenia = useMemo(() => saldosDeSeniaPorAlumno(pagos), [pagos]);

  // Último ingreso de hoy por socio, para el detalle de cada fila
  const ingresosHoy = useMemo(() => {
    const hoy = fechaLocalHoy();
    const porSocio = new Map<string, RegistroAsistencia>();
    for (const a of asistencias) {
      if (a.fecha !== hoy) continue;
      const previo = porSocio.get(a.alumnoId);
      if (!previo || a.timestamp > previo.timestamp) porSocio.set(a.alumnoId, a);
    }
    return porSocio;
  }, [asistencias]);

  const metrica = useMemo(() => {
    const activos = alumnosConEstado.filter((a) => a.activo && a.estadoCuenta !== "INACTIVO");
    const contar = (estado: EstadoCuenta) => activos.filter((a) => a.estadoCuenta === estado).length;
    return {
      total: alumnosConEstado.length,
      alDia: contar("AL_DIA"),
      pendientes: contar("PENDIENTE"),
      morosos: contar("MOROSO"),
      senias: activos.filter((a) => saldosSenia.has(a.id)).length,
      inactivos: alumnosConEstado.length - activos.length,
    };
  }, [alumnosConEstado, saldosSenia]);

  const busquedaDebounced = useDebounce(busqueda, 250);
  const [paginaActual, setPaginaActual] = useState(1);
  const [elementosPorPagina, setElementosPorPagina] = useState(15);

  const alumnosFiltrados = useMemo(() => {
    const q = busquedaDebounced;
    return alumnosConEstado.filter((a) => {
      const activo = a.activo !== false && a.estadoCuenta !== "INACTIVO";
      const coincideFiltro =
        filtro === "TODOS"
          ? activo
          : filtro === "INACTIVO"
          ? !activo
          : filtro === "SENIA"
          ? activo && saldosSenia.has(a.id)
          : a.activo !== false && a.estadoCuenta === filtro;
      const coincideTexto = coincideBusqueda(q, a.nombre, a.usuario, a.dni, a.email, a.celular, a.plan);
      return coincideFiltro && coincideTexto;
    });
  }, [alumnosConEstado, filtro, busquedaDebounced, saldosSenia]);

  useEffect(() => {
    setPaginaActual(1);
  }, [busquedaDebounced, filtro]);

  const totalPaginas = Math.ceil(alumnosFiltrados.length / elementosPorPagina) || 1;
  const alumnosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * elementosPorPagina;
    return alumnosFiltrados.slice(inicio, inicio + elementosPorPagina);
  }, [alumnosFiltrados, paginaActual, elementosPorPagina]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalAbierto(false);
        setModalImportarAbierto(false);
        setAlumnoAEditar(null);
        setAlumnoAEliminar(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const exportarCSVAlumnos = () => {
    const encabezados = [
      "ID",
      "Nombre",
      "Usuario",
      "DNI",
      "Email",
      "Celular",
      "Plan",
      "Estado de Cuenta",
      "Fecha de Alta",
      "Última Asistencia",
      "Tiene Rutina",
    ];
    const filas = alumnosConEstado.map((a) => [
      a.id,
      a.nombre,
      a.usuario || "-",
      a.dni || "-",
      a.email || "-",
      a.celular || "-",
      a.plan,
      ESTADO_CUENTA_LABEL[a.estadoCuenta],
      a.fechaAlta,
      a.ultimaAsistencia || "Sin registros",
      a.tieneRutina ? "Sí" : "No",
    ]);
    descargarCSV("alumnos_atlas_gym", encabezados, filas);
    toast("Lista de alumnos exportada a CSV con éxito", "success");
  };

  const confirmarEliminar = () => {
    if (!alumnoAEliminar) return;
    const nombre = alumnoAEliminar.nombre;
    eliminarAlumno(alumnoAEliminar.id);
    setAlumnoAEliminar(null);
    toast(`Alumno "${nombre}" dado de baja (movido a Inactivos)`, "info");
  };

  if (!usuarioActual || usuarioActual.rol === "ALUMNO") {
    return (
      <AccesoRestringido
        titulo="Panel de alumnos restringido"
        mensaje="La administración de fichas de alumnos, estados de cuenta y altas solo está disponible para entrenadores y administradores."
      />
    );
  }

  const urlPortal = typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;

  const reactivar = (alumno: Alumno) => {
    actualizarAlumno(alumno.id, { activo: true });
    toast(`Alumno "${alumno.nombre}" reactivado con éxito`, "success");
  };

  const planDe = (alumno: Alumno) =>
    planes.find(
      (p) => p.id === alumno.planId || p.nombre.toLowerCase() === (alumno.plan || "").toLowerCase()
    );

  const whatsappDe = (alumno: AlumnoConEstado) => {
    if (!alumno.celular || !tieneCelularWhatsappValido(alumno.celular)) return null;
    const debe = alumno.estadoCuenta === "MOROSO" || alumno.estadoCuenta === "PENDIENTE";
    const mensaje = debe
      ? mensajeRecordatorioCuotaWhatsapp({
          nombre: alumno.nombre,
          plan: alumno.plan,
          estadoCuenta: alumno.estadoCuenta,
          montoTotal: planDe(alumno)?.precio,
          aliasPago: datosCobro.alias,
        })
      : mensajeCredencialesBienvenidaWhatsapp({
          nombre: alumno.nombre,
          usuario: alumno.usuario || alumno.dni || "-",
          claveInicial: alumno.dni ? alumno.dni.replace(/\D/g, "") : "tu DNI",
          urlPortal,
        });
    return { debe, href: construirUrlWaMe(alumno.celular, mensaje) };
  };

  const situacionDe = (alumno: AlumnoConEstado) => {
    if (alumno.activo === false) return "dado de baja";
    const saldo = saldosSenia.get(alumno.id);
    if (saldo) return `falta $${saldo.toLocaleString("es-AR")}`;
    if (alumno.estadoCuenta === "MOROSO" || alumno.estadoCuenta === "PENDIENTE") {
      const meses = mesesAdeudados(alumno.id, pagos, alumno.fechaAlta).length;
      if (meses > 0) return `debe ${meses} ${meses === 1 ? "mes" : "meses"}`;
    }
    const ingreso = ingresosHoy.get(alumno.id);
    if (ingreso) {
      return filtrarAsistenciasActivas([ingreso]).length > 0
        ? "en sala ahora"
        : `vino hoy ${ingreso.hora.slice(0, 5)}`;
    }
    if (!alumno.ultimaAsistencia) return "sin ingresos";
    const dias = calcularDiasDesde(alumno.ultimaAsistencia);
    return dias > 7 ? `sin ingresos en ${dias} días` : formatDiasIngreso(alumno.ultimaAsistencia).toLowerCase();
  };

  const detalleAlumno = (alumno: AlumnoConEstado) => {
    const plan = planDe(alumno);
    const limite = plan ? extraerLimiteDiasSemana(plan.diasPorSemana) : null;
    const frecuencia = !plan ? alumno.plan || "Sin plan" : limite ? `${limite} ${limite === 1 ? "día" : "días"}` : "Libre";
    return (
      <>
        {frecuencia}
        <Separador />
        {situacionDe(alumno)}
      </>
    );
  };

  const filtrosAlumnos: { label: string; value: FiltroAlumnos; cantidad?: number; soloEscritorio?: boolean }[] = [
    { label: "Todos", value: "TODOS" },
    { label: "Al día", value: "AL_DIA", cantidad: metrica.alDia, soloEscritorio: true },
    { label: "Seña", value: "SENIA", cantidad: metrica.senias },
    { label: "Pendientes", value: "PENDIENTE", cantidad: metrica.pendientes },
    { label: "Vencidos", value: "MOROSO", cantidad: metrica.morosos },
    { label: "Inactivos", value: "INACTIVO", cantidad: metrica.inactivos, soloEscritorio: true },
  ];


  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-5 pb-28 pt-5 md:gap-8 md:px-14 md:pb-16 md:pt-12">
      <header className="flex flex-col gap-3 md:gap-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[34px] font-extrabold uppercase leading-[.95] text-white md:text-[40px]">
            Alumnos <span className="text-2xl text-slate-500 md:text-[28px]">{metrica.total - metrica.inactivos}</span>
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setModalImportarAbierto(true)}
              aria-label="Importar CSV"
              title="Importar padrón masivo desde Excel / CSV"
              className="flex size-11 items-center justify-center gap-2 rounded-xl bg-[#162A50] text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 md:w-auto md:px-4"
            >
              <Download className="size-5 md:size-4" />
              <span className="hidden md:inline">Importar CSV</span>
            </button>
            <button
              type="button"
              onClick={exportarCSVAlumnos}
              title="Exportar listado a archivo CSV / Excel"
              className="hidden h-11 items-center gap-2 rounded-xl bg-[#162A50] px-4 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 md:flex"
            >
              <Upload className="size-4" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={() => setModalAbierto(true)}
              aria-label="Agregar alumno"
              className="flex size-11 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-500 md:w-auto md:px-5"
            >
              <Plus className="size-5" />
              <span className="hidden md:inline">Agregar alumno</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row-reverse md:items-center md:justify-between">
          <label className="flex h-12 items-center gap-2 rounded-xl border border-[#2A4677] bg-[#162A50] px-3.5 focus-within:border-blue-400 md:h-11 md:w-80">
            <Search className="size-[18px] shrink-0 text-slate-500" />
            <input
              id="buscar-alumnos"
              type="search"
              aria-label="Buscar alumno"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Nombre, DNI o celular"
              className="min-w-0 flex-1 bg-transparent text-base text-slate-100 outline-none placeholder:text-slate-500 md:text-sm"
            />
          </label>

          <div role="group" aria-label="Filtrar por estado" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
            {filtrosAlumnos.map((f) => {
              const activo = filtro === f.value
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setFiltro(f.value)}
                  className={`flex h-11 shrink-0 items-center rounded-full px-3.5 text-sm transition-colors ${
                    activo
                      ? 'bg-slate-100 font-bold text-[#0E1B36]'
                      : 'border border-[#2A4677] font-semibold text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  {f.label}
                  {f.cantidad !== undefined && (
                    <span
                      className={`ml-2 h-[22px] min-w-[22px] items-center justify-center rounded-full bg-slate-600/30 px-1.5 text-xs font-bold ${
                        f.soloEscritorio ? 'hidden md:inline-flex' : 'inline-flex'
                      }`}
                    >
                      {f.cantidad}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </header>

      {alumnosFiltrados.length === 0 ? (
        <p className="rounded-2xl border border-slate-800 px-5 py-10 text-center text-sm text-slate-500">
          {alumnos.length === 0
            ? "Todavía no hay alumnos cargados. Podés importar tu planilla Excel en segundos con 'Importar CSV'."
            : 'No se encontraron alumnos con ese criterio.'}
        </p>
      ) : (
        <>
          {/* La tabla va primero: en escritorio es la visible y las búsquedas por texto dan con ella. */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-800 md:block">
            <table className="w-full min-w-[860px] border-collapse text-[15px]">
              <thead>
                <tr className="bg-slate-900/60 text-left text-[13px] text-slate-500">
                  <th className="px-5 py-3 font-medium">Alumno</th>
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-5 py-3 font-medium">Rutina</th>
                  <th className="px-5 py-3 font-medium">Último ingreso</th>
                  <th className="px-5 py-3 font-medium">Estado</th>
                  <th className="px-5 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {alumnosPaginados.map((alumno) => {
                  const wa = whatsappDe(alumno)
                  return (
                    <tr key={alumno.id} className="border-t border-slate-800 transition-colors hover:bg-slate-900/40">
                      <td className="px-5 py-3">
                        <Link href={`/alumnos/${alumno.id}`} className="flex items-center gap-3 font-semibold text-white hover:text-blue-300">
                          <Avatar nombre={alumno.nombre} />
                          <span className="min-w-0">
                            <span className="block">{alumno.nombre}</span>
                            {(alumno.usuario || alumno.dni) && (
                              <span className="block text-[13px] font-normal text-slate-500">
                                {alumno.usuario && `@${alumno.usuario}`}
                                {alumno.usuario && alumno.dni && <Separador />}
                                {alumno.dni && `DNI ${alumno.dni}`}
                              </span>
                            )}
                          </span>
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-slate-300">{alumno.plan}</td>
                      <td className="px-5 py-3 text-slate-300">
                        {alumno.tieneRutina ? (
                          <span className="inline-flex items-center gap-1.5"><Dumbbell className="size-3.5 text-slate-500" />Asignada</span>
                        ) : (
                          <span className="text-slate-500">Sin rutina</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-300">
                        {alumno.ultimaAsistencia ? formatDiasIngreso(alumno.ultimaAsistencia) : <span className="text-slate-500">Sin registros</span>}
                      </td>
                      <td className="px-5 py-3">
                        <EstadoCuentaEtiqueta estado={alumno.estadoCuenta} conSenia={saldosSenia.has(alumno.id)} />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {wa && (
                            <a
                              href={wa.href}
                              target="atlas_whatsapp_tab"
                              rel="noopener noreferrer"
                              title={wa.debe ? `Recordar cuota por WhatsApp a ${alumno.nombre}` : `Enviar acceso del portal por WhatsApp a ${alumno.nombre}`}
                              aria-label={`WhatsApp a ${alumno.nombre}`}
                              className={claseIcono}
                            >
                              <WhatsAppIcon className="size-[18px] fill-current" />
                            </a>
                          )}
                          {alumno.activo === false && (
                            <button type="button" onClick={() => reactivar(alumno)} aria-label={`Reactivar a ${alumno.nombre}`} className={claseReactivar}>
                              Reactivar
                            </button>
                          )}
                          <button type="button" onClick={() => setAlumnoAEditar(alumno)} aria-label={`Editar a ${alumno.nombre}`} title="Editar ficha" className={claseIcono}>
                            <Pencil className="size-[18px]" />
                          </button>
                          {alumno.activo !== false && (
                            <button type="button" onClick={() => setAlumnoAEliminar(alumno)} aria-label={`Dar de baja a ${alumno.nombre}`} title="Dar de baja (enviar a Inactivos)" className={claseIcono}>
                              <UserX className="size-[18px]" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Celular: filas simples; editar y dar de baja están en la ficha del socio. */}
          <ul className="md:hidden">
            {alumnosPaginados.map((alumno) => {
              const wa = whatsappDe(alumno)
              return (
                <li key={alumno.id} className="flex items-center gap-3 border-b border-slate-800 py-3 last:border-0">
                  <Avatar nombre={alumno.nombre} />
                  <Link href={`/alumnos/${alumno.id}`} className="min-w-0 flex-1 text-white">
                    <span className="block truncate font-semibold">{alumno.nombre}</span>
                    <span className="block truncate text-[13px] text-slate-400">{detalleAlumno(alumno)}</span>
                  </Link>
                  {wa?.debe && (
                    <a
                      href={wa.href}
                      target="atlas_whatsapp_tab"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp a ${alumno.nombre}`}
                      className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#2A4677] text-slate-200"
                    >
                      <WhatsAppIcon className="size-[18px] fill-current" />
                    </a>
                  )}
                  {alumno.activo === false ? (
                    <button type="button" onClick={() => reactivar(alumno)} aria-label={`Reactivar a ${alumno.nombre}`} className={claseReactivar}>
                      Reactivar
                    </button>
                  ) : (
                    <EstadoCuentaEtiqueta estado={alumno.estadoCuenta} conSenia={saldosSenia.has(alumno.id)} />
                  )}
                </li>
              )
            })}
          </ul>

          <div className="flex flex-col items-center justify-between gap-3 text-[13px] text-slate-500 md:flex-row">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <select
                aria-label="Alumnos por página"
                value={elementosPorPagina}
                onChange={(e) => {
                  setElementosPorPagina(Number(e.target.value))
                  setPaginaActual(1)
                }}
                className="h-11 rounded-xl border border-slate-800 bg-slate-950 px-2.5 text-slate-200 outline-none"
              >
                {[15, 30, 50, 100].map((n) => (
                  <option key={n} value={n}>{n} por página</option>
                ))}
              </select>
              <span>
                {(paginaActual - 1) * elementosPorPagina + 1} a {Math.min(paginaActual * elementosPorPagina, alumnosFiltrados.length)} de {alumnosFiltrados.length}
              </span>
              <button type="button" onClick={exportarCSVAlumnos} className="flex h-11 items-center gap-2 px-1 font-medium text-blue-300 md:hidden">
                <Upload className="size-4" />
                Exportar CSV
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                disabled={paginaActual === 1}
                className="h-11 rounded-xl border border-slate-800 px-3.5 text-slate-300 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="px-1 text-slate-300">Página {paginaActual} de {totalPaginas}</span>
              <button
                type="button"
                onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                disabled={paginaActual === totalPaginas}
                className="h-11 rounded-xl border border-slate-800 px-3.5 text-slate-300 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        </>
      )}

      <ModalNuevoAlumno
        isOpen={modalAbierto}
        onClose={() => setModalAbierto(false)}
      />

      {modalImportarAbierto && (
        <ModalImportarAlumnosCsv
          onClose={() => setModalImportarAbierto(false)}
          onSimular={async (filas) => {
            try {
              return await apiSimularImportacionAlumnos(filas);
            } catch (err: unknown) {
              const detalle = err instanceof Error ? err.message : "";
              toast(`No se pudo revisar la planilla${detalle ? `: ${detalle}` : ""}`, "error");
              return null;
            }
          }}
          onImportar={async (filas) => {
            const res = await importarAlumnosMasivo(filas);
            if (res.ok && res.resumen) {
              toast(
                `Importación completada: ${res.resumen.creados} nuevos, ${res.resumen.actualizados} actualizados y ${res.resumen.pagosInicialesRegistrados} cuotas iniciales cargadas.`,
                "success"
              );
              // Si el servidor dejó avisos (plan inexistente, email inválido...), el modal queda
              // abierto para mostrarlos: si se cerrara, el titular nunca se enteraría.
              const advertencias = res.resumen.advertencias ?? [];
              if (advertencias.length === 0) {
                setModalImportarAbierto(false);
              }
              return advertencias;
            }
            toast(res.error || "No se pudo completar la importación", "error");
            return null;
          }}
        />
      )}

      {alumnoAEditar && (
        <ModalEditarAlumno
          alumno={alumnoAEditar}
          alumnos={alumnos}
          planes={planes}
          onClose={() => setAlumnoAEditar(null)}
          onSubmit={(cambios) => {
            actualizarAlumno(alumnoAEditar.id, cambios);
            setAlumnoAEditar(null);
          }}
        />
      )}

      {alumnoAEliminar && (
        <ModalConfirmarBaja
          alumno={alumnoAEliminar}
          onCancel={() => setAlumnoAEliminar(null)}
          onConfirm={confirmarEliminar}
        />
      )}
    </div>
  );
}
