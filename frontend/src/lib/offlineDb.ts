import { openDB, deleteDB } from 'idb';
import type { OfflineSnapshot } from '@/types';

const DB_NAME = 'legajo_offline_store';
const DB_VERSION = 1;
const STORE_NAME = 'snapshot';
const KEY = 'current';

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

/** Ante una base corrupta o bloqueada, la elimina para que la próxima sync la recree. */
async function recrearDb(): Promise<void> {
  try {
    await deleteDB(DB_NAME);
  } catch {
    // Si no se puede eliminar, el próximo intento vuelve a tratar
  }
}

export async function guardarSnapshot(data: OfflineSnapshot): Promise<void> {
  try {
    const db = await getDb();
    await db.put(STORE_NAME, data, KEY);
  } catch (error) {
    // Base corrupta o quota llena: se limpia para permitir re-sincronizar.
    // Se propaga el error para que el llamador (useOfflineSync) lo informe.
    await recrearDb();
    throw error;
  }
}

export async function obtenerSnapshot(): Promise<OfflineSnapshot | null> {
  try {
    const db = await getDb();
    const result = await db.get(STORE_NAME, KEY);
    return result ?? null;
  } catch {
    await recrearDb();
    return null;
  }
}

export async function limpiarSnapshot(): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(STORE_NAME, KEY);
  } catch {
    await recrearDb();
  }
}
