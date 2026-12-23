# Frontend — PWA "Legajo en el bolsillo"

PWA del trabajador minero: React 19 + Vite + TypeScript + Tailwind CSS 4,
mobile-first, con modo offline basado en IndexedDB.

## Requisitos

- Node.js 22+ y npm
- Backend corriendo en `http://localhost:5235` (el proxy `/api` de Vite apunta ahí)

## Desarrollo

```powershell
npm install
npm run dev        # http://localhost:5173
```

## Tests y build

```powershell
npm run test -- --run   # 216 tests en 51 suites (Vitest + React Testing Library + jsdom)
npm run test            # modo watch
npm run lint            # oxlint (0 warnings, 0 errors)
npm run build           # tsc -b && vite build && service worker (vite-plugin-pwa)
```

Los tests usan `fake-indexeddb` (configurado en `src/test/setup.ts`) para
IndexedDB y `@testing-library/user-event` para interacciones.

## Arquitectura

```
src/
├─ components/
│  ├ ui/            # Design System (@base-ui/react + Tailwind v4): button, input, select,
│  │                # textarea, card, dialog, confirm-dialog, badge, status-badge,
│  │                # alert-banner, empty-state, skeleton, page-header, table, toast
│  ├ auth/          # AuthGuard (solo-lectura offline), SoloMovilGuard, PantallaSoloMovil y AuthShell
│  ├ layout/        # Header, BottomNav, OfflineIndicator, RelojVivo, InstallButton, AppLayout
│  ├ dashboard/     # TarjetaSemaforo, ContadoresRapidos, ListaPrioritaria, ResumenDocumental
│  ├ documentos/    # ListaDocumentos, ModalCargaDocumento, VisorArchivo
│  ├ alertas/       # TarjetaAlerta, BadgeNoLeidas
│  ├ garita/        # CredencialVerificacion y ModalEscanerQr (cámara en vivo + imagen)
│  └ admin/         # AdminGuard, RedireccionPorRol, AdminLayout (sidebar responsive),
│                   # MarcaSemaforo, TarjetasPadron, TablaPadron, ModalNuevoTrabajador,
│                   # ModalNotificar, ModalObservar, ModalCargaDelegada, ModalTipoDocumento
├─ contexts/
│  ├ AuthContext.tsx    # sesión: login/logout, usuario persistido en localStorage
│  └ OfflineContext.tsx # isOffline, ultimaSync, errorFecha, syncNow()
├─ hooks/
│  ├ useDashboard.ts    # fetch online + fallback offline con recálculo local
│  ├ useDocumentos.ts   # CRUD multipart + validación de archivos (5 MB, JPG/PNG/PDF)
│  ├ useAlertas.ts      # bandeja + marcar leída/leídas
│  ├ useOfflineSync.ts  # sync automática al volver la conexión (debounce 300 ms)
│  ├ useEscapeClose.ts  # cierre de modales con tecla Escape
│  ├ useEsEscritorio.ts # detección reactiva de viewport de escritorio (>= 1024px)
│  └ usePadron.ts, useLegajoDetalle.ts, useTiposAdmin.ts, useBackups.ts  # panel RRHH
├─ lib/
│  ├ apiClient.ts   # fetch wrapper: auth, refresh en 401 (opt-out), OfflineError, 204, FormData
│  ├ offlineDb.ts   # snapshot único en IndexedDB (legajo_offline_store)
│  ├ semaforo.ts    # recálculo local en America/Argentina/San_Juan + validarFechaDispositivo
│  ├ qrToken.ts     # extracción y validación de qrToken desde URL o texto leído
│  ├ adminQueries.ts # padronQueryString (filtros del padrón → query string)
│  ├ descargas.ts   # descargarBlob (CSV)
│  └ utils.ts       # cn(), formatearFecha/formatearFechaHora
├─ pages/           # Login (empleados), RecuperarContrasena, RestablecerContrasena,
│                   # Dashboard, Documentos, Alertas, QR, Perfil, garita/{Verificacion,BusquedaDni}
│  └ admin/         # LoginRrhh, PanelRrhh, LegajoDetalle, TiposDocumento, Backups
├─ test/
│  ├ setup.ts, utils.tsx
│  └ integration/   # login→dashboard→carga, flujo offline, admin-flow (roles/rutas)
└─ types/index.ts   # tipos compartidos (espejo de los DTOs del backend)
```

Estado global: Context API + hooks custom (sin librerías externas). Los hooks
leen del servidor cuando hay conexión y del snapshot de IndexedDB cuando no,
recalculando el estado de vigencia con la fecha local de San Juan.

## Modo offline

1. Al iniciar sesión (y en cada sync), `useOfflineSync` guarda un snapshot
   completo: usuario, documentos, tipos, alertas, dashboard y
   `ultimaSyncServidor` (hora del servidor).
2. Sin conexión, `AuthGuard` permite el modo solo lectura si existe snapshot.
3. El semáforo y los estados se recalculan localmente (`lib/semaforo.ts`).
4. **Anti-manipulación de fecha:** si la fecha del dispositivo es anterior a
   `ultimaSyncServidor`, la app se bloquea y exige corregir la hora.
5. Las mutaciones (cargar/renovar/eliminar/marcar) están bloqueadas offline.

## Rutas

| Ruta | Acceso |
|---|---|
| `/login` | Público — **solo móvil (`< 1024 px`)** vía `SoloMovilGuard` (en PC muestra QR + WhatsApp para pasar al celular) |
| `/recuperar`, `/restablecer` | Público (disponible en móvil y PC para empleados y RRHH) |
| `/admin/login` | Público (acceso exclusivo de RRHH con validación por rol) |
| `/verificacion/:qrToken`, `/garita` | Público (garita con búsqueda por DNI y escáner QR en vivo/imagen, rate-limited en backend) |
| `/dashboard`, `/documentos`, `/alertas`, `/qr`, `/perfil` | AuthGuard + RedireccionPorRol + **SoloMovilGuard** (online o solo-lectura offline; un ADMINISTRADOR va a `/admin`) |
| `/admin`, `/admin/trabajadores/:id`, `/admin/tipos`, `/admin/backups` | AdminGuard (solo rol `ADMINISTRADOR`, online) |

## Panel de RRHH (`/admin`)

- **Padrón**: tarjetas de métricas, búsqueda con debounce (DNI, nombre o
  especialidad), filtros rápidos (Verde/Amarillo/Rojo/Pendientes de
  revisión/Inactivos), tabla paginada, export CSV y "Imprimir / Exportar PDF"
  (trae todos los resultados filtrados y usa `window.print()` con la sección
  `nomina-impresion`).
- **Detalle del legajo**: datos y semáforo, dar de baja/reactivar, notificación
  manual, validar u observar documentos (motivo obligatorio), subir documento
  por RRHH (queda VALIDADO), ver archivo con `VisorArchivo` e historial de
  verificaciones en garita.
- **Tipos de documento**: lista completa (incluye inactivos), crear, editar y
  activar/desactivar.
- **Backups**: listado y ejecución de respaldo manual.
- Tras el login el usuario se redirige a `/` → los `ADMINISTRADOR` van a
  `/admin` y el resto a `/dashboard` (`RedireccionPorRol`).

## PWA

- `vite-plugin-pwa` con `registerType: 'autoUpdate'` (precache del bundle).
- Manifest: `Legajo en el bolsillo`, theme `#0f2e5a`, iconos 192/512 en `public/icons/`.
- `InstallButton` captura `beforeinstallprompt` en el header.
