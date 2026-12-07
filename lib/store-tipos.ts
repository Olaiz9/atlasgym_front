// lib/store-tipos.ts
// Tipos públicos del store (lib/store.tsx): lo que devuelve useAppData().
import {
  Alumno,
  Pago,
  EstadoPago,
  EstadoCuenta,
  UsuarioSesion,
  Rutina,
  VideoTecnica,
  Plan,
  Aviso,
  SesionEntrenamiento,
  RegistroAsistencia,
  DatosCobro,
} from "./types";
import { RespuestaImportacionMasivaDto } from "./api-client";
import { FilaImportacionAlumno } from "./csv-import";

export interface ErrorSincronizacion {
  id: string;
  mensaje: string;
}

export type ResultadoAgregarAlumno =
  | { ok: true; alumno: Alumno }
  | { ok: false; error: string; status?: number };

export type ResultadoAgregarPago =
  | { ok: true; pago: Pago }
  | { ok: false; error: string; esIncierto?: boolean; status?: number };

export interface AppDataContextValue {
  alumnos: Alumno[];
  pagos: Pago[];
  rutinas: Rutina[];
  videosTecnica: VideoTecnica[];
  planes: Plan[];
  avisos: Aviso[];
  usuarioActual: UsuarioSesion | null;
  ultimoErrorSync: ErrorSincronizacion | null;
  /** false mientras llega la primera carga del servidor después de iniciar sesión. */
  datosListos: boolean;
  limpiarErrorSync: () => void;
  actualizarUsuarioActual: (
    cambios: Partial<UsuarioSesion> & { password?: string; passwordActual?: string }
  ) => void;
  guardarPerfilUsuario: (
    cambios: Partial<UsuarioSesion> & { password?: string; passwordActual?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  iniciarSesion: (
    rolOIdentificador?: "ADMIN" | "ALUMNO" | string,
    emailOPassword?: string,
    passwordOpcional?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  cerrarSesion: () => void;
  agregarAlumno: (alumno: Omit<Alumno, "id">) => Promise<ResultadoAgregarAlumno>;
  actualizarAlumno: (id: string, cambios: Partial<Omit<Alumno, "id">>) => void;
  eliminarAlumno: (id: string) => void;
  asignarCredencialesAlumno: (alumnoId: string, usuario: string, password: string) => Promise<void>;
  blanquearClaveAlumno: (
    alumnoId: string
  ) => Promise<{ ok: boolean; usuario?: string; claveTemporal?: string; error?: string }>;
  importarAlumnosMasivo: (
    filas: FilaImportacionAlumno[]
  ) => Promise<{ ok: boolean; resumen?: RespuestaImportacionMasivaDto; error?: string }>;
  marcarAsistenciaAlumno: (id: string, fecha?: string) => void;
  agregarPago: (
    pago: Omit<Pago, "id"> & { usuarioApp?: string; passwordApp?: string }
  ) => Promise<ResultadoAgregarPago>;
  refrescarPagos: () => Promise<boolean>;
  actualizarEstadoPago: (id: string, estado: EstadoPago) => void;
  completarSaldoPago: (id: string, metodo?: string) => Promise<{ ok: boolean; error?: string }>;
  datosCobro: DatosCobro;
  guardarDatosCobro: (datos: { alias: string; titular: string }) => Promise<{ ok: boolean; error?: string }>;
  anularPago: (id: string, motivo: string) => Promise<{ ok: boolean; error?: string }>;
  eliminarPago: (id: string) => void;
  agregarRutina: (rutina: Omit<Rutina, "id">) => Rutina;
  actualizarRutina: (id: string, cambios: Partial<Omit<Rutina, "id">>) => void;
  asignarRutinaAAlumno: (rutinaId: string, alumnoId: string) => void;
  eliminarRutina: (id: string) => void;
  getRutinaDeAlumno: (alumnoId: string) => Rutina | undefined;
  agregarVideoTecnica: (video: Omit<VideoTecnica, "id">) => VideoTecnica;
  eliminarVideoTecnica: (id: string) => void;
  agregarPlan: (plan: Omit<Plan, "id">) => Plan;
  actualizarPlan: (id: string, cambios: Partial<Omit<Plan, "id">>) => void;
  eliminarPlan: (id: string) => { ok: boolean; motivo?: string };
  crearAviso: (aviso: Omit<Aviso, "id" | "leidoPor">) => Aviso;
  marcarAvisoLeido: (avisoId: string, usuarioId: string) => void;
  marcarTodosAvisosLeidos: (usuarioId: string) => void;
  eliminarAviso: (avisoId: string) => void;
  getAvisosParaUsuario: (usuario: UsuarioSesion | null) => Aviso[];
  getCantidadAvisosNoLeidos: (usuario: UsuarioSesion | null) => number;
  getAlumno: (id: string) => Alumno | undefined;
  getEstadoCuenta: (alumnoId: string) => EstadoCuenta;
  getPagosDeAlumno: (alumnoId: string) => Pago[];
  // Historial de entrenamiento
  sesionesEntrenamiento: SesionEntrenamiento[];
  guardarSesion: (sesion: Omit<SesionEntrenamiento, "id">) => void;
  getUltimaSesion: (alumnoId: string, rutinaId: string, diaId: string) => SesionEntrenamiento | undefined;
  // Módulo de Asistencias y Tótem
  asistencias: RegistroAsistencia[];
  refrescarAsistencias: () => Promise<void>;
  cargarHistorialAsistenciasRango: (
    desde: string,
    hasta: string
  ) => Promise<{ ok: boolean; cantidad?: number; error?: string }>;
  registrarAsistenciaPorDni: (
    dni: string,
    opciones?: { omitirApiRemota?: boolean }
  ) => {
    ok: boolean;
    yaRegistrado?: boolean;
    alumno?: Alumno;
    estadoCuenta?: EstadoCuenta;
    motivo?: string;
    asistenciasSemana?: number;
    limiteDiasSemana?: number | null;
    excedeLimiteSemanal?: boolean;
  };
  eliminarAsistencia: (id: string) => void;
}
