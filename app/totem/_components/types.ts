import { Alumno, EstadoCuenta } from '@/lib/types'

export type EstadoTotem = 'IDLE' | 'EXITO' | 'ALERTA' | 'ERROR'

export type EstadoTerminal =
  | 'VERIFICANDO'
  | 'VINCULADA'
  | 'CLAVE_INVALIDA'
  | 'SIN_CONEXION'
  | 'SIN_VINCULAR'

export interface ResultadoFeedback {
  alumno?: Alumno
  estadoCuenta?: EstadoCuenta
  motivo?: string
  esDuplicado?: boolean
  tituloError?: string
}
