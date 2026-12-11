# Parte 4 — Frontend PWA del Trabajador — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir la PWA completa del trabajador minero con modo offline real, recálculo local del semáforo, validación anti-manipulación de fecha, y vista pública de Garita.

**Architecture:** React 19 + Context API + hooks custom para estado global. IndexedDB (idb) para snapshot offline. Fetch wrapper custom para API calls con retry y manejo de errores. shadcn/ui para componentes accesibles. Vitest + React Testing Library para tests. vite-plugin-pwa para ServiceWorker y manifest.

**Tech Stack:** React 19, Vite 8, TypeScript 7, Tailwind CSS 4, idb, qrcode.react, lucide-react, shadcn/ui, Vitest, React Testing Library, fake-indexeddb, msw

**Spec:** `docs/superpowers/specs/2026-12-11-parte-4-pwa-trabajador-design.md` y `specs/PARTE_4_FRONTEND_PWA_TRABAJADOR_Y_OFFLINE.md`

## Global Constraints

- Rama: `feat/parte-4-pwa-trabajador` desde `main`
- Mobile-first, diseño basado en `prototipo.png` (azul petróleo `#0f2e5a`)
- Zona horaria: `America/Argentina/San_Juan` para todos los cálculos de fecha
- Límite de archivo: 5 MB, formatos JPG/PNG/PDF
- Backend completo en Partes 1-3 (~20 endpoints REST)
- TDD: test primero, ver que falla, implementar, ver que pasa
- Commits frecuentes con mensajes descriptivos

## Review Focus

- Usuario retrocede la fecha del dispositivo en modo offline → debe bloquear con error claro
- Token JWT expira mientras está offline → debe permitir modo solo-lectura, no redirigir a login
- IndexedDB corrupto o lleno → debe manejar gracefully y permitir re-sincronizar
- ServiceWorker no se actualiza → debe mostrar botón "Actualizar app" cuando hay nueva versión
- Conexión intermitente (sube/baja rápidamente) → debe debouncer sincronización y no duplicar requests

---

## Fase 1: Setup y fundamentos

### Task 1: Configurar shadcn/ui y componentes base

**Files:**
- Modify: `frontend/package.json` (agregar deps de shadcn/ui)
- Create: `frontend/components.json` (config de shadcn/ui)
- Create: `frontend/src/lib/utils.ts` (helper `cn()` de shadcn/ui)
- Create: `frontend/src/components/ui/button.tsx`
- Create: `frontend/src/components/ui/input.tsx`
- Create: `frontend/src/components/ui/card.tsx`
- Create: `frontend/src/components/ui/dialog.tsx`
- Create: `frontend/src/components/ui/badge.tsx`

**Interfaces:**
- Produces: Componentes UI base (Button, Input, Card, Dialog, Badge) con API de shadcn/ui
- Produces: `cn(...classes: string[]): string` en `lib/utils.ts`

- [ ] **Step 1: Instalar shadcn/ui CLI y dependencias**

```bash
cd frontend
npx shadcn@latest init
```

Seleccionar: TypeScript, Tailwind CSS 4, `src/components/ui`, alias `@/components`, `@/lib/utils`.

- [ ] **Step 2: Agregar componentes base**

```bash
npx shadcn@latest add button input card dialog badge
```

- [ ] **Step 3: Verificar que compila**

```bash
npm run build
```

Expected: Build exitoso sin errores.

- [ ] **Step 4: Commit**

```bash
git add frontend/
git commit -m "feat(frontend): configurar shadcn/ui y componentes base"
```

---

### Task 2: Configurar Vitest + React Testing Library

**Files:**
- Modify: `frontend/package.json` (agregar devDeps: vitest, @testing-library/react, @testing-library/jest-dom, fake-indexeddb, msw, jsdom)
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/test/setup.ts`
- Create: `frontend/src/test/utils.tsx` (wrapper custom para tests con providers)

**Interfaces:**
- Produces: Setup de Vitest con jsdom, Testing Library, fake-indexeddb
- Produces: `renderWithProviders(ui: ReactElement): RenderResult` en `test/utils.tsx`

- [ ] **Step 1: Instalar dependencias de testing**

```bash
cd frontend
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event fake-indexeddb msw jsdom @vitest/coverage-v8
```

- [ ] **Step 2: Crear `vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

- [ ] **Step 3: Crear `src/test/setup.ts`**

```typescript
import '@testing-library/jest-dom';
import 'fake-indexeddb/auto';
```

- [ ] **Step 4: Crear `src/test/utils.tsx`**

```typescript
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import type { ReactElement } from 'react';

export function renderWithProviders(ui: ReactElement) {
  return render(<BrowserRouter>{ui}</BrowserRouter>);
}

export * from '@testing-library/react';
```

- [ ] **Step 5: Agregar script de test en package.json**

```json
"scripts": {
  "test": "vitest",
  "test:ui": "vitest --ui",
  "test:coverage": "vitest --coverage"
}
```

- [ ] **Step 6: Crear test de verificación**

`src/test/smoke.test.tsx`:

```typescript
import { describe, it, expect } from 'vitest';

describe('Test setup', () => {
  it('should work', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 7: Correr tests**

```bash
npm run test
```

Expected: 1 test passing.

- [ ] **Step 8: Commit**

```bash
git add frontend/
git commit -m "test(frontend): configurar Vitest + React Testing Library"
```

---

### Task 3: Types TypeScript

**Files:**
- Create: `frontend/src/types/index.ts`

**Interfaces:**
- Produces: Types para Usuario, Documento, TipoDocumento, Alerta, Dashboard, Verificacion, AuthResponse, etc.

- [ ] **Step 1: Crear types basados en los DTOs del backend**

```typescript
// src/types/index.ts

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

export interface OfflineSnapshot {
  usuario: Usuario;
  documentos: Documento[];
  tiposDocumento: TipoDocumento[];
  alertas: Alerta[];
  dashboard: DashboardResponse;
  ultimaSyncServidor: string; // ISO 8601 UTC del servidor
}
```

- [ ] **Step 2: Verificar que compila**

```bash
npm run build
```

Expected: Build exitoso.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/types/
git commit -m "feat(frontend): agregar types TypeScript"
```

---

### Task 4: apiClient.ts con auth, retry y manejo de errores

**Files:**
- Create: `frontend/src/lib/apiClient.ts`
- Test: `frontend/src/lib/apiClient.test.ts`

**Interfaces:**
- Consumes: Types de `types/index.ts`
- Produces: `apiFetch<T>(url: string, options?: RequestInit): Promise<T>`
- Produces: `OfflineError` class
- Produces: `intentarRefreshToken(): Promise<boolean>`

- [ ] **Step 1: Escribir tests de apiClient**

```typescript
// src/lib/apiClient.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiFetch, OfflineError } from './apiClient';

describe('apiFetch', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('debe agregar Authorization header si hay token', async () => {
    localStorage.setItem('accessToken', 'test-token');
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: 'test' }),
    });
    global.fetch = mockFetch;

    await apiFetch('/api/test');

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/test',
      expect.objectContaining({
        headers: expect.any(Headers),
      })
    );
    const headers = mockFetch.mock.calls[0][1].headers;
    expect(headers.get('Authorization')).toBe('Bearer test-token');
  });

  it('debe lanzar OfflineError si fetch falla por red', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    global.fetch = mockFetch;

    await expect(apiFetch('/api/test')).rejects.toThrow(OfflineError);
  });
});
```

- [ ] **Step 2: Correr tests (deben fallar)**

```bash
npm run test src/lib/apiClient.test.ts
```

Expected: FAIL (apiClient no existe).

- [ ] **Step 3: Implementar apiClient.ts**

```typescript
// src/lib/apiClient.ts

export class OfflineError extends Error {
  constructor(message = 'Sin conexión a internet') {
    super(message);
    this.name = 'OfflineError';
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('accessToken');
  
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  
  try {
    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401) {
      const refreshed = await intentarRefreshToken();
      if (!refreshed) {
        throw new Error('Sesión expirada');
      }
      return apiFetch<T>(url, options);
    }
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Error en la solicitud' }));
      throw new Error(error.message || `HTTP ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new OfflineError();
    }
    throw error;
  }
}

export async function intentarRefreshToken(): Promise<boolean> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return false;
  
  try {
    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    
    if (!response.ok) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      return false;
    }
    
    const data = await response.json();
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return true;
  } catch {
    return false;
  }
}
```

- [ ] **Step 4: Correr tests (deben pasar)**

```bash
npm run test src/lib/apiClient.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/apiClient.ts frontend/src/lib/apiClient.test.ts
git commit -m "feat(frontend): apiClient con auth, retry y manejo de errores"
```

---

### Task 5: offlineDb.ts con idb

**Files:**
- Create: `frontend/src/lib/offlineDb.ts`
- Test: `frontend/src/lib/offlineDb.test.ts`

**Interfaces:**
- Consumes: `OfflineSnapshot` de `types/index.ts`
- Produces: `guardarSnapshot(data: OfflineSnapshot): Promise<void>`
- Produces: `obtenerSnapshot(): Promise<OfflineSnapshot | null>`
- Produces: `limpiarSnapshot(): Promise<void>`

- [ ] **Step 1: Escribir tests de offlineDb**

```typescript
// src/lib/offlineDb.test.ts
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
```

- [ ] **Step 2: Correr tests (deben fallar)**

```bash
npm run test src/lib/offlineDb.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implementar offlineDb.ts**

```typescript
// src/lib/offlineDb.ts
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
  return await db.get(STORE_NAME, KEY);
}

export async function limpiarSnapshot(): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, KEY);
}
```

- [ ] **Step 4: Correr tests (deben pasar)**

```bash
npm run test src/lib/offlineDb.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/offlineDb.ts frontend/src/lib/offlineDb.test.ts
git commit -m "feat(frontend): offlineDb con IndexedDB"
```

---

### Task 6: semaforo.ts con recálculo local y validación de fecha

**Files:**
- Create: `frontend/src/lib/semaforo.ts`
- Test: `frontend/src/lib/semaforo.test.ts`

**Interfaces:**
- Consumes: Types de `types/index.ts`
- Produces: `validarFechaDispositivo(ultimaSyncServidor: string): { valido: boolean; error?: string }`
- Produces: `calcularEstadoOffline(documento: Documento, tiposDocumento: TipoDocumento[]): EstadoDocumento`
- Produces: `calcularSemaforoOffline(usuarioActivo: boolean, documentos: Documento[], tiposDocumento: TipoDocumento[]): { semaforo: EstadoVerificado; motivo: string | null }`

- [ ] **Step 1: Escribir tests de validación de fecha**

```typescript
// src/lib/semaforo.test.ts
import { describe, it, expect } from 'vitest';
import { validarFechaDispositivo } from './semaforo';

describe('validarFechaDispositivo', () => {
  it('debe retornar válido si la fecha del dispositivo es posterior a la última sync', () => {
    const ultimaSync = new Date(Date.now() - 86400000).toISOString(); // ayer
    const resultado = validarFechaDispositivo(ultimaSync);
    expect(resultado.valido).toBe(true);
  });

  it('debe retornar inválido si la fecha del dispositivo es anterior a la última sync', () => {
    const ultimaSync = new Date(Date.now() + 86400000).toISOString(); // mañana
    const resultado = validarFechaDispositivo(ultimaSync);
    expect(resultado.valido).toBe(false);
    expect(resultado.error).toContain('fecha');
  });
});
```

- [ ] **Step 2: Correr tests (deben fallar)**

```bash
npm run test src/lib/semaforo.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implementar semaforo.ts**

```typescript
// src/lib/semaforo.ts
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

function obtenerHoyEnSanJuan(): string {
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
```

- [ ] **Step 4: Agregar más tests (recálculo de semáforo)**

```typescript
describe('calcularEstadoOffline', () => {
  it('debe retornar VENCIDO si la fecha de vencimiento es anterior a hoy', () => {
    const documento = {
      idDocumento: 1,
      idTipoDocumento: 1,
      tipoNombre: 'Test',
      obligatorio: true,
      tieneVencimiento: true,
      fechaVencimiento: '2020-01-01',
      estado: 'VIGENTE' as const,
      estadoRevision: 'VALIDADO' as const,
      nombreArchivo: 'test.pdf',
      fechaActualizacion: new Date().toISOString(),
    };
    const tipos = [{ idTipoDocumento: 1, nombre: 'Test', obligatorio: true, diasAviso: 15 }];
    
    const estado = calcularEstadoOffline(documento, tipos);
    expect(estado).toBe('VENCIDO');
  });
});
```

- [ ] **Step 5: Correr tests (deben pasar)**

```bash
npm run test src/lib/semaforo.test.ts
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/lib/semaforo.ts frontend/src/lib/semaforo.test.ts
git commit -m "feat(frontend): recálculo local del semáforo y validación anti-manipulación de fecha"
```

---

## Fase 2: Contextos y hooks

### Task 7: AuthContext con login/logout/refresh

**Files:**
- Create: `frontend/src/contexts/AuthContext.tsx`
- Test: `frontend/src/contexts/AuthContext.test.tsx`

**Interfaces:**
- Consumes: `apiFetch`, `intentarRefreshToken` de `lib/apiClient.ts`
- Consumes: `guardarSnapshot`, `limpiarSnapshot` de `lib/offlineDb.ts`
- Produces: `AuthProvider`, `useAuth()` hook
- Produces: `login(email, password)`, `logout()`, `registrar(data)`, `usuario`, `isAuthenticated`

- [ ] **Step 1: Escribir tests de AuthContext**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar AuthContext.tsx**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

### Task 8: OfflineContext con estado de conexión y validación de fecha

**Files:**
- Create: `frontend/src/contexts/OfflineContext.tsx`
- Test: `frontend/src/contexts/OfflineContext.test.tsx`

**Interfaces:**
- Consumes: `obtenerSnapshot` de `lib/offlineDb.ts`
- Consumes: `validarFechaDispositivo` de `lib/semaforo.ts`
- Produces: `OfflineProvider`, `useOffline()` hook
- Produces: `isOffline`, `ultimaSync`, `errorFecha`, `syncNow()`

- [ ] **Step 1: Escribir tests de OfflineContext (incluyendo validación de fecha)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar OfflineContext.tsx con listeners de `navigator.onLine`**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

### Task 9: useDashboard hook con sincronización offline

**Files:**
- Create: `frontend/src/hooks/useDashboard.ts`
- Test: `frontend/src/hooks/useDashboard.test.ts`

**Interfaces:**
- Consumes: `apiFetch` de `lib/apiClient.ts`
- Consumes: `obtenerSnapshot`, `guardarSnapshot` de `lib/offlineDb.ts`
- Consumes: `calcularSemaforoOffline` de `lib/semaforo.ts`
- Consumes: `useOffline()` de `contexts/OfflineContext.tsx`
- Produces: `useDashboard()` → `{ dashboard, loading, error, refetch }`

- [ ] **Step 1: Escribir tests (online fetch, offline fallback, recálculo local)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar useDashboard.ts**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

### Task 10: useDocumentos hook con carga/renovación/eliminación

**Files:**
- Create: `frontend/src/hooks/useDocumentos.ts`
- Test: `frontend/src/hooks/useDocumentos.test.ts`

**Interfaces:**
- Consumes: `apiFetch` de `lib/apiClient.ts`
- Consumes: `obtenerSnapshot`, `guardarSnapshot` de `lib/offlineDb.ts`
- Consumes: `useOffline()` de `contexts/OfflineContext.tsx`
- Produces: `useDocumentos()` → `{ documentos, tiposDocumento, loading, error, cargarDocumento, renovarDocumento, eliminarDocumento, refetch }`

- [ ] **Step 1: Escribir tests (listar, cargar, renovar, eliminar, validación de archivo)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar useDocumentos.ts**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

### Task 11: useAlertas hook con marcar como leída

**Files:**
- Create: `frontend/src/hooks/useAlertas.ts`
- Test: `frontend/src/hooks/useAlertas.test.ts`

**Interfaces:**
- Consumes: `apiFetch` de `lib/apiClient.ts`
- Consumes: `obtenerSnapshot`, `guardarSnapshot` de `lib/offlineDb.ts`
- Produce: `useAlertas()` → `{ alertas, sinLeer, loading, error, marcarLeida, marcarTodasLeidas, refetch }`

- [ ] **Step 1: Escribir tests**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar useAlertas.ts**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

### Task 12: useOfflineSync hook para sincronización automática

**Files:**
- Create: `frontend/src/hooks/useOfflineSync.ts`
- Test: `frontend/src/hooks/useOfflineSync.test.ts`

**Interfaces:**
- Consumes: `apiFetch` de `lib/apiClient.ts`
- Consumes: `guardarSnapshot` de `lib/offlineDb.ts`
- Consumes: `useOffline()` de `contexts/OfflineContext.tsx`
- Produce: `useOfflineSync()` → hook que sincroniza automáticamente cuando vuelve la conexión

- [ ] **Step 1: Escribir tests (sincronización al volver online, debounce)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar useOfflineSync.ts con listener de `online` event y debounce**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

## Fase 3: Layout y navegación

### Task 13: Componentes de layout (Header, BottomNav, OfflineIndicator, RelojVivo)

**Files:**
- Create: `frontend/src/components/layout/Header.tsx`
- Create: `frontend/src/components/layout/BottomNav.tsx`
- Create: `frontend/src/components/layout/OfflineIndicator.tsx`
- Create: `frontend/src/components/layout/RelojVivo.tsx`
- Create: `frontend/src/components/layout/AppLayout.tsx`
- Test: `frontend/src/components/layout/OfflineIndicator.test.tsx`

**Interfaces:**
- Consumes: `useOffline()` de `contexts/OfflineContext.tsx`
- Consumes: `useAuth()` de `contexts/AuthContext.tsx`
- Produce: `AppLayout` con Header, contenido, BottomNav
- Produce: `OfflineIndicator` que muestra estado de conexión
- Produce: `RelojVivo` con fecha/hora actualizándose cada segundo

- [ ] **Step 1: Escribir tests de OfflineIndicator**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar componentes de layout**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

### Task 14: Router y AuthGuard con soporte offline

**Files:**
- Modify: `frontend/src/App.tsx` (router completo)
- Modify: `frontend/src/main.tsx` (providers)
- Create: `frontend/src/components/auth/AuthGuard.tsx`
- Test: `frontend/src/components/auth/AuthGuard.test.tsx`

**Interfaces:**
- Consumes: `useAuth()`, `useOffline()`
- Produce: `AuthGuard` que permite modo solo-lectura si hay snapshot y está offline
- Produce: Router con todas las rutas (login, registro, dashboard, documentos, alertas, qr, perfil, garita)

- [ ] **Step 1: Escribir tests de AuthGuard (token expirado + offline = solo lectura)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar AuthGuard y configurar router en App.tsx**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

## Fase 4: Pantallas de autenticación

### Task 15: Login, Registro y Recuperar Contraseña

**Files:**
- Create: `frontend/src/pages/Login.tsx`
- Create: `frontend/src/pages/Registro.tsx`
- Create: `frontend/src/pages/RecuperarContrasena.tsx`
- Test: `frontend/src/pages/Login.test.tsx`

**Interfaces:**
- Consumes: `useAuth()` de `contexts/AuthContext.tsx`
- Produce: Pantallas de autenticación con validación de formularios

- [ ] **Step 1: Escribir tests de Login (submit exitoso, error de credenciales, bloqueo por intentos)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar Login.tsx con formulario y validación**
- [ ] **Step 4: Implementar Registro.tsx con checkbox de consentimiento**
- [ ] **Step 5: Implementar RecuperarContrasena.tsx**
- [ ] **Step 6: Correr tests (deben pasar)**
- [ ] **Step 7: Commit**

---

## Fase 5: Pantallas del trabajador

### Task 16: Dashboard con semáforo, contadores y listas de atención

**Files:**
- Create: `frontend/src/pages/Dashboard.tsx`
- Create: `frontend/src/components/dashboard/TarjetaSemaforo.tsx`
- Create: `frontend/src/components/dashboard/ContadoresRapidos.tsx`
- Create: `frontend/src/components/dashboard/ListaPrioritaria.tsx`
- Create: `frontend/src/components/dashboard/ResumenDocumental.tsx`
- Test: `frontend/src/pages/Dashboard.test.tsx`

**Interfaces:**
- Consumes: `useDashboard()` de `hooks/useDashboard.ts`
- Consumes: `useOffline()` de `contexts/OfflineContext.tsx`
- Produce: Dashboard completo con semáforo, contadores, listas de atención, resumen documental

- [ ] **Step 1: Escribir tests de Dashboard (renderizado, semáforo verde/amarillo/rojo, modo offline)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar componentes del dashboard**
- [ ] **Step 4: Implementar Dashboard.tsx**
- [ ] **Step 5: Correr tests (deben pasar)**
- [ ] **Step 6: Commit**

---

### Task 17: Documentos con modal de carga y visor

**Files:**
- Create: `frontend/src/pages/Documentos.tsx`
- Create: `frontend/src/components/documentos/ModalCargaDocumento.tsx`
- Create: `frontend/src/components/documentos/ListaDocumentos.tsx`
- Create: `frontend/src/components/documentos/VisorArchivo.tsx`
- Test: `frontend/src/pages/Documentos.test.tsx`

**Interfaces:**
- Consumes: `useDocumentos()` de `hooks/useDocumentos.ts`
- Produce: Pantalla de documentos con carga/renovación/eliminación
- Produce: Modal de carga con validación de archivo (5MB, JPG/PNG/PDF) y confirmación previa

- [ ] **Step 1: Escribir tests (listar documentos, cargar con validación, renovar, eliminar)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar ModalCargaDocumento con validación en cliente**
- [ ] **Step 4: Implementar ListaDocumentos y VisorArchivo**
- [ ] **Step 5: Implementar Documentos.tsx**
- [ ] **Step 6: Correr tests (deben pasar)**
- [ ] **Step 7: Commit**

---

### Task 18: Alertas, QR y Perfil

**Files:**
- Create: `frontend/src/pages/Alertas.tsx`
- Create: `frontend/src/pages/QR.tsx`
- Create: `frontend/src/pages/Perfil.tsx`
- Create: `frontend/src/components/alertas/TarjetaAlerta.tsx`
- Create: `frontend/src/components/alertas/BadgeNoLeidas.tsx`
- Test: `frontend/src/pages/Alertas.test.tsx`

**Interfaces:**
- Consumes: `useAlertas()` de `hooks/useAlertas.ts`
- Consumes: `useAuth()` de `contexts/AuthContext.tsx`
- Produce: Pantalla de alertas con badge de no leídas
- Produce: Pantalla QR con código dinámico y reloj en vivo
- Produce: Pantalla Perfil con edición de datos

- [ ] **Step 1: Escribir tests de Alertas**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar Alertas.tsx, QR.tsx, Perfil.tsx**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

## Fase 6: Vista de Garita

### Task 19: Verificación por QR y búsqueda por DNI

**Files:**
- Create: `frontend/src/pages/garita/Verificacion.tsx`
- Create: `frontend/src/pages/garita/BusquedaDni.tsx`
- Test: `frontend/src/pages/garita/Verificacion.test.tsx`

**Interfaces:**
- Consumes: `apiFetch` de `lib/apiClient.ts`
- Produce: `/verificacion/:qrToken` — vista pública de verificación por QR
- Produce: `/garita` — búsqueda por DNI con resultado de verificación

- [ ] **Step 1: Escribir tests (verificación por QR, búsqueda por DNI, trabajador inactivo)**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Implementar Verificacion.tsx y BusquedaDni.tsx**
- [ ] **Step 4: Correr tests (deben pasar)**
- [ ] **Step 5: Commit**

---

## Fase 7: PWA

### Task 20: Configurar vite-plugin-pwa con manifest y ServiceWorker

**Files:**
- Modify: `frontend/vite.config.ts` (configurar VitePWA)
- Create: `frontend/public/manifest.webmanifest` (o generado por plugin)
- Create: `frontend/public/icons/icon-192.png`
- Create: `frontend/public/icons/icon-512.png`
- Create: `frontend/src/components/layout/InstallButton.tsx`
- Test: `frontend/src/components/layout/InstallButton.test.tsx`

**Interfaces:**
- Produce: ServiceWorker con precache de bundles
- Produce: Manifest con `name: "Legajo en el bolsillo"`, `theme_color: "#0f2e5a"`
- Produce: `InstallButton` que captura `beforeinstallprompt`

- [ ] **Step 1: Escribir tests de InstallButton**
- [ ] **Step 2: Correr tests (deben fallar)**
- [ ] **Step 3: Configurar vite-plugin-pwa en vite.config.ts**
- [ ] **Step 4: Crear íconos 192x192 y 512x512**
- [ ] **Step 5: Implementar InstallButton.tsx**
- [ ] **Step 6: Correr tests (deben pasar)**
- [ ] **Step 7: Build de producción y verificar ServiceWorker**

```bash
npm run build
npm run preview
```

Expected: ServiceWorker registrado, manifest cargado, app instalable.

- [ ] **Step 8: Commit**

```bash
git add frontend/
git commit -m "feat(frontend): configurar PWA con ServiceWorker y manifest"
```

---

## Fase 8: Integración y polish

### Task 21: Integración completa y tests E2E de flujos críticos

**Files:**
- Modify: `frontend/src/App.tsx` (integrar todos los providers y rutas)
- Create: `frontend/src/test/integration/login-dashboard.test.tsx`
- Create: `frontend/src/test/integration/offline-flow.test.tsx`

**Interfaces:**
- Consume: Todos los contextos, hooks y componentes anteriores
- Produce: Tests de integración de flujos completos

- [ ] **Step 1: Escribir test de integración: login → dashboard → cargar documento**
- [ ] **Step 2: Escribir test de integración: modo offline → recálculo de semáforo → validación de fecha**
- [ ] **Step 3: Correr tests (deben pasar)**
- [ ] **Step 4: Correr suite completa de tests**

```bash
npm run test
```

Expected: Todos los tests pasando.

- [ ] **Step 5: Build de producción**

```bash
npm run build
```

Expected: Build exitoso sin errores ni warnings.

- [ ] **Step 6: Lint**

```bash
npm run lint
```

Expected: Sin errores.

- [ ] **Step 7: Commit**

```bash
git add frontend/
git commit -m "test(frontend): tests de integración de flujos críticos"
```

---

### Task 22: Documentación y README del frontend

**Files:**
- Create: `frontend/README.md`
- Modify: `README.md` (actualizar estado a Día 12 de 15)

- [ ] **Step 1: Escribir README del frontend con instrucciones de desarrollo, build y testing**
- [ ] **Step 2: Actualizar README principal con estado de Parte 4 completada**
- [ ] **Step 3: Commit**

```bash
git add frontend/README.md README.md
git commit -m "docs: README del frontend y estado de Parte 4"
```

---

## Self-review checklist

- [ ] Cada pantalla de la spec tiene una tarea: Login, Registro, Dashboard, Documentos, Alertas, QR, Perfil, Garita QR, Garita DNI
- [ ] Los cinco Review Focus tienen test en su tarea:
  - Validación de fecha → Task 6 y Task 8
  - Token expirado offline → Task 14
  - IndexedDB corrupto → Task 5
  - ServiceWorker update → Task 20
  - Conexión intermitente → Task 12
- [ ] Nombres de hooks y funciones coinciden entre tareas
- [ ] No hay pasos "TBD" ni código duplicado innecesario
- [ ] Todas las tareas tienen ciclo TDD completo (test → fail → implement → pass → commit)
