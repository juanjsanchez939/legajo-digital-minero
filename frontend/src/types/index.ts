export type RolUsuario = 'TRABAJADOR' | 'ADMINISTRADOR';
export type EstadoDocumento = 'VIGENTE' | 'PROXIMO' | 'VENCIDO';
export type EstadoRevision = 'PENDIENTE' | 'VALIDADO' | 'OBSERVADO';
export type TipoAlerta = 'PUSH' | 'EMAIL' | 'DASHBOARD';
export type EstadoVerificado = 'VERDE' | 'AMARILLO' | 'ROJO';

export interface Usuario {
  idUsuario: number;
  nombreCompleto: string;
  dni: string;
  email: string;
  telefono: string;
  especialidad?: string;
  fotoPerfilUrl?: string;
  rol: RolUsuario;
  qrToken: string;
  activo: boolean;
  recibirAlertasEmail: boolean;
}

export interface TipoDocumento {
  idTipoDocumento: number;
  nombre: string;
  descripcion?: string;
  obligatorio: boolean;
  diasAviso: number;
}

export interface Documento {
  idDocumento: number;
  idTipoDocumento: number;
  tipoNombre: string;
  obligatorio: boolean;
  descripcion?: string;
  tieneVencimiento: boolean;
  fechaVencimiento?: string; // YYYY-MM-DD
  estado: EstadoDocumento;
  estadoRevision: EstadoRevision;
  observacionRrhh?: string;
  nombreArchivo: string;
  fechaActualizacion: string; // ISO 8601
}

export interface Alerta {
  idAlerta: number;
  tipo: TipoAlerta;
  mensaje: string;
  fechaEnvio: string; // ISO 8601
  fechaLeida?: string; // ISO 8601
  idDocumento?: number;
  documentoNombre?: string;
}

export interface DashboardResponse {
  semaforo: EstadoVerificado;
  motivo?: string;
  vigentes: number;
  proximos: number;
  vencidos: number;
  pendientes: number;
  observados: number;
  faltantes: number;
  documentos: Documento[];
  documentosFaltantes: TipoDocumento[];
  fechaSincronizacionUtc: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiraEnUtc: string;
  usuario: Usuario;
}

export interface VerificacionResponse {
  nombreCompleto: string;
  dniEnmascarado: string;
  especialidad?: string;
  fotoPerfilUrl?: string;
  activo: boolean;
  semaforoGeneral: EstadoVerificado;
  motivo?: string;
  fechaHoraConsultaUtc: string;
  documentos: Array<{
    tipoNombre: string;
    estadoVigencia: EstadoDocumento;
    estadoRevision: EstadoRevision;
    fechaVencimiento?: string;
  }>;
}

export interface PerfilUsuario {
  idUsuario: number;
  nombreCompleto: string;
  dni: string;
  email: string;
  telefono: string;
  especialidad?: string;
  fotoPerfilUrl?: string;
  recibirAlertasEmail: boolean;
  rol: RolUsuario;
}

export interface MisAlertasResponse {
  sinLeer: number;
  alertas: Alerta[];
}

export interface OfflineSnapshot {
  usuario: Usuario;
  documentos: Documento[];
  tiposDocumento: TipoDocumento[];
  alertas: Alerta[];
  dashboard: DashboardResponse;
  ultimaSyncServidor: string; // ISO 8601 UTC del servidor
}
