import type { EstadoVerificado } from '@/types';

export interface PadronParams {
  page?: number;
  pageSize?: number;
  busqueda?: string;
  estadoSemaforo?: EstadoVerificado;
  activo?: boolean;
  pendientesRevision?: boolean;
}

/** Serializa los filtros del padrón a query string (sin `?` inicial). */
export function padronQueryString(params: PadronParams): string {
  const search = new URLSearchParams();

  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.pageSize !== undefined) search.set('pageSize', String(params.pageSize));

  const busqueda = params.busqueda?.trim();
  if (busqueda) search.set('busqueda', busqueda);

  if (params.estadoSemaforo !== undefined) {
    search.set('estadoSemaforo', params.estadoSemaforo);
  }
  if (params.activo !== undefined) search.set('activo', String(params.activo));
  if (params.pendientesRevision !== undefined) {
    search.set('pendientesRevision', String(params.pendientesRevision));
  }

  return search.toString();
}
