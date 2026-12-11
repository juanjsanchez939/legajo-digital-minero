import { openDB } from 'idb';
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

export async function guardarSnapshot(data: OfflineSnapshot): Promise<void> {
  const db = await getDb();
  await db.put(STORE_NAME, data, KEY);
}

export async function obtenerSnapshot(): Promise<OfflineSnapshot | null> {
  const db = await getDb();
  const result = await db.get(STORE_NAME, KEY);
  return result ?? null;
}

export async function limpiarSnapshot(): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, KEY);
}
