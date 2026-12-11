import { describe, it, expect, beforeEach } from 'vitest';
import { guardarSnapshot, obtenerSnapshot, limpiarSnapshot } from './offlineDb';
import type { OfflineSnapshot } from '@/types';

describe('offlineDb', () => {
  beforeEach(async () => {
    await limpiarSnapshot();
  });

  it('debe guardar y obtener snapshot', async () => {
    const snapshot: OfflineSnapshot = {
      usuario: { idUsuario: 1, nombreCompleto: 'Test', dni: '123', email: 'test@test.com', telefono: '123', rol: 'TRABAJADOR', qrToken: 'abc', activo: true, recibirAlertasEmail: true },
      documentos: [],
      tiposDocumento: [],
      alertas: [],
      dashboard: { semaforo: 'VERDE', vigentes: 0, proximos: 0, vencidos: 0, pendientes: 0, observados: 0, faltantes: 0, documentos: [], documentosFaltantes: [], fechaSincronizacionUtc: new Date().toISOString() },
      ultimaSyncServidor: new Date().toISOString(),
    };

    await guardarSnapshot(snapshot);
    const obtenido = await obtenerSnapshot();

    expect(obtenido).toEqual(snapshot);
  });

  it('debe retornar null si no hay snapshot', async () => {
    const obtenido = await obtenerSnapshot();
    expect(obtenido).toBeNull();
  });
});
