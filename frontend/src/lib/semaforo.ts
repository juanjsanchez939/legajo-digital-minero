import type { Documento, TipoDocumento, EstadoDocumento, EstadoVerificado } from '@/types';

export function validarFechaDispositivo(ultimaSyncServidor: string): { valido: boolean; error?: string } {
  const ahoraDispositivo = new Date();
  const ultimaSync = new Date(ultimaSyncServidor);
  
  if (ahoraDispositivo < ultimaSync) {
    return {
      valido: false,
      error: 'La fecha de tu dispositivo es anterior a la última conexión. Actualizá la fecha y hora de tu móvil para continuar.'
    };
  }
  
  return { valido: true };
}

export function obtenerHoyEnSanJuan(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/San_Juan'
  });
}

function diferenciaDias(fecha1: string, fecha2: string): number {
  const d1 = new Date(fecha1);
  const d2 = new Date(fecha2);
  const diffTime = d2.getTime() - d1.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function calcularEstadoOffline(
  documento: Documento,
  tiposDocumento: TipoDocumento[]
): EstadoDocumento {
  const hoy = obtenerHoyEnSanJuan();
  const tipo = tiposDocumento.find(t => t.idTipoDocumento === documento.idTipoDocumento);
  
  if (!tipo || !documento.tieneVencimiento || !documento.fechaVencimiento) {
    return 'VIGENTE';
  }
  
  if (documento.fechaVencimiento < hoy) return 'VENCIDO';
  
  const diasRestantes = diferenciaDias(hoy, documento.fechaVencimiento);
  if (diasRestantes <= tipo.diasAviso) return 'PROXIMO';
  
  return 'VIGENTE';
}

export function calcularSemaforoOffline(
  usuarioActivo: boolean,
  documentos: Documento[],
  tiposDocumento: TipoDocumento[]
): { semaforo: EstadoVerificado; motivo: string | null } {
  if (!usuarioActivo) {
    return { semaforo: 'ROJO', motivo: 'TRABAJADOR INACTIVO / NO HABILITADO' };
  }
  
  const tiposObligatorios = tiposDocumento.filter(t => t.obligatorio);
  const faltantes = tiposObligatorios.filter(tipo =>
    !documentos.some(d => d.idTipoDocumento === tipo.idTipoDocumento)
  );
  
  if (faltantes.length > 0) {
    return { semaforo: 'ROJO', motivo: 'FALTAN DOCUMENTOS OBLIGATORIOS' };
  }
  
  const estados = documentos.map(d => calcularEstadoOffline(d, tiposDocumento));
  
  if (estados.includes('VENCIDO') || documentos.some(d => d.estadoRevision === 'OBSERVADO')) {
    return { semaforo: 'ROJO', motivo: 'HAY DOCUMENTOS VENCIDOS U OBSERVADOS' };
  }
  
  if (estados.includes('PROXIMO') || documentos.some(d => d.estadoRevision === 'PENDIENTE')) {
    return { semaforo: 'AMARILLO', motivo: 'HAY DOCUMENTOS PRÓXIMOS A VENCER O PENDIENTES DE REVISIÓN' };
  }
  
  return { semaforo: 'VERDE', motivo: null };
}
