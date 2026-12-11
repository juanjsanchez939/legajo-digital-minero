# Parte 4 — Frontend PWA del Trabajador, Modo Offline y Vista de Garita (diseño)

**Fecha:** 2026-12-11
**Estado:** pendiente de aprobación
**Rama:** `feat/parte-4-pwa-trabajador` (desde `main`)
**Spec funcional:** `specs/PARTE_4_FRONTEND_PWA_TRABAJADOR_Y_OFFLINE.md`

## 1. Intención

Construir la Aplicación Web Progresiva (PWA) completa para el trabajador minero, con soporte real de modo offline en alta montaña (sin señal), recálculo local del semáforo de aptitud, y vista pública de Garita para verificación por QR y DNI. Al terminar, un trabajador puede:

- Registrarse, iniciar sesión y gestionar sus documentos desde el móvil
- Ver su semáforo de aptitud actualizado incluso sin conexión a internet
- Mostrar su código QR dinámico en la garita de ingreso
- Un supervisor de garita puede verificar la aptitud de cualquier trabajador escaneando el QR o buscando por DNI

## 2. Objetivos

- PWA instalable con ServiceWorker y manifest
- Modo offline real: dashboard, documentos, alertas y QR funcionan sin señal
- Recálculo local del semáforo usando la fecha del dispositivo en timezone San Juan
- Validación anti-manipulación de fecha (detectar si el usuario retrocede el reloj)
- 5 pantallas del trabajador: Login/Registro, Dashboard, Documentos, Alertas, QR+Perfil
- 2 vistas públicas de Garita: verificación por QR y búsqueda por DNI
- Sincronización automática cuando vuelve la conexión
- Tests con Vitest + React Testing Library

## 3. No objetivos

- Panel de RRHH (Parte 5)
- Push notifications reales (solo in-app)
- Sincronización bidireccional compleja (solo snapshot completo)
- Soporte de múltiples idiomas (solo español)
- Optimizaciones de performance extremas (la PWA es para ~500 usuarios)

## 4. Restricciones

- Stack definido: React 19 + Vite 8 + TypeScript 7 + Tailwind CSS 4
- Dependencias ya instaladas: `idb` (IndexedDB), `qrcode.react`, `lucide-react`, `vite-plugin-pwa`
- Backend completo (Partes 1-3) con ~20 endpoints REST
- Diseño mobile-first basado en `prototipo.png` (colores: azul petróleo `#0f2e5a`, semáforo verde/amarillo/rojo)
- Zona horaria de negocio: `America/Argentina/San_Juan`
- Límite de archivo: 5 MB, formatos JPG/PNG/PDF

## 5. Alternativas consideradas

### Estado global y arquitectura de datos

**Opción A: Context API + hooks custom (ELEGIDA)**
- `AuthContext` (sesión, login/logout)
- `OfflineContext` (estado de conexión, última sincronización, validación de fecha)
- Hooks: `useDashboard()`, `useDocumentos()`, `useAlertas()`, `useOfflineSync()`
- Cada hook maneja su propia lógica de fetch + cache en IndexedDB
- **Pro**: Simple, sin dependencias externas, fácil de testear, lógica de sincronización específica por entidad
- **Contra**: Algo de repetición en hooks (mitigado con utilidades compartidas)

**Opción B: Zustand + service layer centralizado**
- Store único con Zustand
- `ApiService` centralizado
- **Pro**: Estado predecible, lógica en un solo lugar
- **Contra**: Más boilerplate, curva de aprendizaje, menos flexible para sincronización por entidad

**Decisión**: Opción A. El proyecto ya tiene `idb` instalado, la lógica de sincronización es específica por entidad (dashboard, documentos, alertas tienen ciclos distintos), y evita agregar otra dependencia.

### Componentes UI

**Opción 1: shadcn/ui (ELEGIDA)**
- Componentes copy-paste basados en Radix UI + Tailwind
- Accesibilidad incluida (ARIA, focus management, keyboard navigation)
- **Pro**: No reinventar la rueda, componentes probados, accesible por defecto
- **Contra**: Agrega dependencia de Radix, menos control sobre el markup final

**Opción 2: Componentes custom con Tailwind**
- Construir cada componente desde cero
- **Pro**: Bundle más chico, sin dependencias extra
- **Contra**: Más trabajo inicial, hay que implementar accesibilidad manualmente

**Decisión**: Opción 1. La PWA tiene muchos componentes interactivos (modales, formularios, dropdowns) y shadcn/ui ya resuelve accesibilidad y estados de loading/error.

### Testing

**Opción 1: Vitest + React Testing Library (ELEGIDA)**
- Unit tests de componentes y hooks
- Tests de integración de flujos
- Mock de IndexedDB con `fake-indexeddb`
- **Pro**: Rápido, integrado con Vite, cubre lógica de negocio
- **Contra**: No prueba el ServiceWorker real ni el modo offline en navegador

**Opción 2: Playwright (E2E)**
- Tests de navegador real, puede simular modo offline
- **Pro**: Confianza alta, prueba la PWA completa
- **Contra**: Más lento, más complejo de mantener

**Opción 3: Ambos**
- Vitest para lógica + Playwright para flujos críticos
- **Pro**: Cobertura completa
- **Contra**: Más setup inicial, dos suites de tests

**Decisión**: Opción 1. El modo offline y la lógica de sincronización se pueden testear adecuadamente con mocks de IndexedDB y `navigator.onLine`. Playwright sería ideal pero agrega complejidad innecesaria para esta fase.

### API client

**Opción 1: Fetch nativo con wrapper custom (ELEGIDA)**
- `apiClient.ts` con función `apiFetch(url, options)` que maneja auth, errores, retry
- Sin dependencias externas
- **Pro**: Control total, bundle mínimo, ya conocés fetch
- **Contra**: Hay que implementar retry/interceptors manualmente

**Opción 2: ky (fetch moderno)**
- Librería pequeña (~3KB) sobre fetch
- **Pro**: Menos código custom, retry automático
- **Contra**: Dependencia extra

**Opción 3: TanStack Query**
- Cache automático, refetch on focus, optimistic updates
- **Pro**: Resuelve sincronización y cache
- **Contra**: Más complejo, puede solaparse con la lógica de IndexedDB

**Decisión**: Opción 1. Ya tenés IndexedDB para cache offline, y la lógica de sincronización es específica de tu caso (snapshot completo, no por entidad). Un wrapper simple de fetch da control total sin dependencias extra.

### Formularios

**Decisión**: Controlled components con `useState`. Los formularios son simples (login, registro, carga de documento) y no justifican agregar React Hook Form.

## 6. Decisiones

### 6.1 Arquitectura de carpetas

```
frontend/src/
├── components/
│   ├── ui/              # shadcn/ui (button, input, modal, card, etc.)
│   ├── dashboard/       # TarjetaSemaforo, ListaDocumentos, ContadoresRapidos
│   ├── documentos/      # ModalCargaDocumento, ListaDocumentos, VisorArchivo
│   ├── alertas/         # TarjetaAlerta, BadgeNoLeidas
│   └── layout/          # Header, BottomNav, OfflineIndicator, RelojVivo
├── contexts/
│   ├── AuthContext.tsx  # Sesión, login/logout, refresh token
│   └── OfflineContext.tsx # Estado de conexión, última sync, validación de fecha
├── hooks/
│   ├── useDashboard.ts
│   ├── useDocumentos.ts
│   ├── useAlertas.ts
│   ├── useOfflineSync.ts
│   └── useRelojVivo.ts
├── lib/
│   ├── apiClient.ts     # Fetch wrapper con auth, retry, manejo de errores
│   ├── offlineDb.ts     # IndexedDB con idb (snapshot, ultimaSyncServidor)
│   ├── semaforo.ts      # Recálculo local del semáforo + validación de fecha
│   └── utils.ts         # Helpers (fechas, validaciones, formateo)
├── pages/
│   ├── Login.tsx
│   ├── Registro.tsx
│   ├── RecuperarContrasena.tsx
│   ├── Dashboard.tsx
│   ├── Documentos.tsx
│   ├── Alertas.tsx
│   ├── QR.tsx
│   ├── Perfil.tsx
│   └── garita/
│       ├── Verificacion.tsx  # /verificacion/:qrToken
│       └── BusquedaDni.tsx   # /garita
├── types/
│   └── index.ts         # Tipos TypeScript compartidos
├── App.tsx              # Router + providers
└── main.tsx             # Entry point + ServiceWorker registration
```

### 6.2 Flujo de datos offline

1. **Login exitoso**:
   - Guardar tokens (accessToken, refreshToken) en `localStorage`
   - Fetch de dashboard, documentos, alertas, perfil
   - Guardar snapshot completo en IndexedDB: `{ usuario, documentos, tiposDocumento, alertas, ultimaSyncServidor: <timestamp del servidor> }`

2. **Cada fetch exitoso** (dashboard, documentos, etc.):
   - Actualizar el snapshot correspondiente en IndexedDB
   - Actualizar `ultimaSyncServidor` con el timestamp del servidor

3. **Modo offline** (`navigator.onLine === false` o fetch falla):
   - Leer snapshot de IndexedDB
   - **Validar fecha del dispositivo**: comparar `new Date()` con `ultimaSyncServidor`. Si la fecha del dispositivo es ANTERIOR a la última sync, mostrar pantalla de error: "La fecha de tu dispositivo es incorrecta. Actualizá la fecha y hora de tu móvil."
   - Recalcular semáforo localmente usando `fecha_vencimiento` vs hoy (timezone San Juan)
   - Mostrar indicador "🟠 Modo Offline — Últ. sinc: dd/MM/yyyy HH:mm"

4. **Vuelve la conexión** (`navigator.onLine === true`):
   - Intentar refresh de token en background
   - Sincronizar datos (fetch de dashboard, documentos, alertas)
   - Actualizar snapshot en IndexedDB
   - Mostrar indicador "🟢 En línea"

### 6.3 AuthGuard offline

```typescript
// Regla crítica (HU-11):
// Si el accessToken expiró PERO:
//   - Hay snapshot válido en IndexedDB
//   - navigator.onLine === false (o refresh falla por error de red)
// → NO redirigir a login, entrar en Modo Offline de Solo Lectura
// → Permitir ver Dashboard, Documentos, Alertas, QR
// → Bloquear acciones de escritura (cargar documento, marcar alerta como leída)

// Si el accessToken expiró Y está online:
// → Intentar refresh con refreshToken
// → Si refresh falla (401, refreshToken expirado) → redirigir a login
```

### 6.4 Validación anti-manipulación de fecha

```typescript
// lib/semaforo.ts
export function validarFechaDispositivo(ultimaSyncServidor: string): 
  { valido: boolean; error?: string } {
  
  const ahoraDispositivo = new Date();
  const ultimaSync = new Date(ultimaSyncServidor);
  
  // Si la fecha del dispositivo es ANTERIOR a la última sincronización,
  // es claramente manipulación (el usuario retrocedió el reloj)
  if (ahoraDispositivo < ultimaSync) {
    return {
      valido: false,
      error: "La fecha de tu dispositivo es anterior a la última conexión. Actualizá la fecha y hora de tu móvil para continuar."
    };
  }
  
  return { valido: true };
}

// Si la validación falla, OfflineContext muestra una pantalla completa de error
// y bloquea el acceso al dashboard hasta que el usuario corrija la fecha.
```

### 6.5 Recálculo local del semáforo

```typescript
// lib/semaforo.ts
export function calcularEstadoOffline(
  documento: Documento,
  tiposDocumento: TipoDocumento[]
): EstadoDocumento {
  // Obtener "hoy" en timezone San Juan
  const hoy = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/San_Juan'
  }); // formato YYYY-MM-DD
  
  const tipo = tiposDocumento.find(t => t.idTipoDocumento === documento.idTipoDocumento);
  if (!tipo) return 'VIGENTE';
  
  if (!documento.tieneVencimiento || !documento.fechaVencimiento) {
    return 'VIGENTE';
  }
  
  const fechaVencimiento = documento.fechaVencimiento; // "2026-12-15"
  
  if (fechaVencimiento < hoy) return 'VENCIDO';
  
  const diasRestantes = diferenciaDias(hoy, fechaVencimiento);
  if (diasRestantes <= tipo.diasAviso) return 'PROXIMO';
  
  return 'VIGENTE';
}

export function calcularSemaforoOffline(
  usuarioActivo: boolean,
  documentos: Documento[],
  tiposDocumento: TipoDocumento[]
): { semaforo: string; motivo: string | null } {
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

### 6.6 ServiceWorker y precache

Usar `vite-plugin-pwa` con estrategia `generateSW`:
- Precache de todos los bundles HTML/CSS/JS
- Runtime cache para API calls (strategy: network-first, fallback to cache)
- Manifest con `name: "Legajo en el bolsillo"`, `short_name: "LegajoMinero"`, `theme_color: "#0f2e5a"`
- Botón "Instalar App" que captura `beforeinstallprompt`

### 6.7 API client

```typescript
// lib/apiClient.ts
export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('accessToken');
  
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  headers.set('Content-Type', 'application/json');
  
  try {
    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401) {
      // Intentar refresh
      const refreshed = await intentarRefreshToken();
      if (!refreshed) {
        throw new Error('Sesión expirada');
      }
      // Reintentar la llamada original
      return apiFetch<T>(url, options);
    }
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    // Si es error de red (offline), lanzar error específico
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new OfflineError('Sin conexión a internet');
    }
    throw error;
  }
}
```

### 6.8 IndexedDB con idb

```typescript
// lib/offlineDb.ts
import { openDB } from 'idb';

const DB_NAME = 'legajo_offline_store';
const DB_VERSION = 1;

export async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('snapshot')) {
        db.createObjectStore('snapshot');
      }
    },
  });
}

export async function guardarSnapshot(data: OfflineSnapshot) {
  const db = await getDb();
  await db.put('snapshot', data, 'current');
}

export async function obtenerSnapshot(): Promise<OfflineSnapshot | null> {
  const db = await getDb();
  return await db.get('snapshot', 'current');
}

export async function limpiarSnapshot() {
  const db = await getDb();
  await db.delete('snapshot', 'current');
}
```

### 6.9 Testing

- **Vitest** como test runner (integrado con Vite)
- **React Testing Library** para tests de componentes
- **fake-indexeddb** para mock de IndexedDB
- **msw** (Mock Service Worker) para mock de API calls
- Tests de:
  - Hooks custom (`useDashboard`, `useOfflineSync`)
  - Utilidades (`semaforo.ts`, `apiClient.ts`)
  - Componentes críticos (TarjetaSemaforo, ModalCargaDocumento)
  - Flujos de integración (login → dashboard → cargar documento)

## 7. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Usuario manipula la fecha del dispositivo para evitar vencimientos | Validación anti-manipulación: comparar fecha del dispositivo con `ultimaSyncServidor` |
| IndexedDB lleno o corrupto | Límite de snapshot (~1MB), limpieza automática de datos viejos, manejo de errores en `offlineDb.ts` |
| ServiceWorker no se actualiza | Versionado en `vite.config.ts`, botón "Actualizar app" en el header |
| Token expira en modo offline | AuthGuard permite modo solo-lectura si hay snapshot válido |
| Conexión intermitente (sube/baja) | Retry con backoff exponencial en `apiClient.ts`, debounce de sincronización |

## 8. Lo que queda al implementador

- Instalar shadcn/ui y configurar componentes base
- Implementar `apiClient.ts` con retry y manejo de errores
- Implementar `offlineDb.ts` con idb
- Implementar `semaforo.ts` con recálculo local y validación de fecha
- Crear contexts (`AuthContext`, `OfflineContext`)
- Crear hooks custom (`useDashboard`, `useDocumentos`, `useAlertas`, `useOfflineSync`)
- Construir las 5 pantallas del trabajador + 2 vistas de Garita
- Configurar `vite-plugin-pwa` con manifest y ServiceWorker
- Escribir tests con Vitest + React Testing Library
- Respetar el diseño visual de `prototipo.png` (colores, layout, tipografía)

## 9. Definition of Done

- [ ] La PWA es instalable (manifest + ServiceWorker)
- [ ] Login/Registro/Recuperar contraseña funcionan
- [ ] Dashboard muestra semáforo, contadores, listas de atención prioritaria
- [ ] Documentos permite cargar/renovar/eliminar con validación en cliente
- [ ] Alertas muestra bandeja con badge de no leídas
- [ ] QR muestra código dinámico + reloj en vivo
- [ ] Modo offline funciona: dashboard, documentos, alertas, QR visibles sin señal
- [ ] Recálculo local del semáforo funciona en modo offline
- [ ] Validación anti-manipulación de fecha bloquea si el usuario retrocede el reloj
- [ ] Vista de Garita permite verificar por QR y por DNI
- [ ] Tests con Vitest cubren hooks, utils y componentes críticos
- [ ] Build de producción sin errores ni warnings
- [ ] Lint (oxlint) sin errores
