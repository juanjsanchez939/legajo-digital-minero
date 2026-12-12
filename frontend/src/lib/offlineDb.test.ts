import { describe, it, expect, beforeEach, vi } from 'vitest';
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

describe('offlineDb con base corrupta', () => {
  it('obtenerSnapshot retorna null e intenta recrear la base', async () => {
    vi.resetModules();
    const deleteDB = vi.fn().mockResolvedValue(undefined);
    vi.doMock('idb', () => ({
      openDB: vi.fn().mockRejectedValue(new Error('database corrupt')),
      deleteDB,
    }));

    const modulo = await import('./offlineDb');
    const obtenido = await modulo.obtenerSnapshot();

    expect(obtenido).toBeNull();
    expect(deleteDB).toHaveBeenCalledWith('legajo_offline_store');

    vi.doUnmock('idb');
    vi.resetModules();
  });

  it('limpiarSnapshot no lanza si la base está corrupta', async () => {
    vi.resetModules();
    vi.doMock('idb', () => ({
      openDB: vi.fn().mockRejectedValue(new Error('database corrupt')),
      deleteDB: vi.fn().mockResolvedValue(undefined),
    }));

    const modulo = await import('./offlineDb');
    await expect(modulo.limpiarSnapshot()).resolves.toBeUndefined();

    vi.doUnmock('idb');
    vi.resetModules();
  });
});
