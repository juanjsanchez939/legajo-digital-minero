# Etapa 1 — Fundaciones, Design System y Shells de Navegación — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir el sistema de diseño empresarial (tokens Tailwind v4, tipografías, efectos/transiciones, primitivas y componentes UI) y modernizar los dos shells de navegación (`AppLayout` móvil PWA y `AdminLayout` escritorio/móvil RRHH) manteniendo los 167 tests existentes en verde.

**Architecture:** Se completan todos los tokens semánticos en `frontend/src/index.css`, se unifica `cn` desde `@/lib/utils` en todo `src/components/ui/`, se agregan los componentes empresariales faltantes sobre `@base-ui/react` + `lucide-react` y se actualizan `AppLayout` y `AdminLayout` preservando roles ARIA, etiquetas de test y reglas de impresión (`print:hidden`). Esta es la Etapa 1 de 5; las Etapas 2 a 5 consumirán estos componentes y tokens en planes independientes.

**Tech Stack:** React 19, Vite 8, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `@base-ui/react`, `class-variance-authority`, `lucide-react`, Vitest, React Testing Library.

**Spec:** [2026-12-15-modernizacion-frontend-design.md](file:///c:/Users/juan/Desktop/legajo-digital-minero/docs/superpowers/specs/2026-12-15-modernizacion-frontend-design.md)

## Global Constraints

- Stack fijo: sin agregar dependencias npm nuevas (sin librerías UI ni de animación externas).
- Tema claro corporativo de alto contraste basado en azul minero (`#0f2e5a`), superficies `#f4f6f9`/`#ffffff` y semáforo AAA (`#15803d` verde, `#b45309` ámbar, `#b91c1c` rojo).
- Tipografías `Inter` y `JetBrains Mono` cargadas vía Google Fonts en `index.html` con `display=swap` y fallback inmediato del sistema (`system-ui`, `ui-monospace`).
- Cero emojis operativos en la interfaz; únicamente íconos `lucide-react` con `strokeWidth={1.75}` por defecto.
- Todas las transiciones y animaciones deben animar solo `transform`/`opacity` y respetar `@media (prefers-reduced-motion: reduce)`.
- Textos 100 % en español; preservar `print:hidden` en navegación de RRHH y compatibilidad con los 167 tests actuales (`npm run test -- --run`, `npm run lint`, `npm run build`).

## Review Focus

1. **Links duplicados en `AdminLayout` responsive:** Si el sidebar de escritorio y el drawer móvil montan dos copias simultáneas de los mismos `<NavLink>`, los tests existentes (`getByRole('link', { name: 'Padrón' })`) y lectores de pantalla fallan; se debe usar un único `<aside>` responsive (cubierto en Task 6).
2. **`ConfirmDialog` con acción async lenta o doble clic:** Pulsar confirmar dos veces o mientras `loading={true}` podría disparar la acción destructiva repetida; el botón de confirmación debe deshabilitarse durante `loading` y mostrar estado visual (cubierto en Task 3).
3. **`useToast` invocado en tests unitarios aislados sin `ToastProvider`:** Páginas testeadas de forma aislada no deben explotar al llamar `useToast()`; el hook debe devolver un fallback seguro no-op cuando no hay provider (cubierto en Task 4).
4. **Banner offline con reloj manipulado (`errorFecha`):** En `OfflineIndicator`, el estado `errorFecha` debe seguir rindiendo `role="alert"` con el mensaje de error y el estado normal debe mantener los textos `"Sin conexión — modo solo lectura"` y `"Última sync"` (cubierto en Task 5).
5. **Contraste y cierre en `Dialog` / `ConfirmDialog` en español:** El botón de cierre por defecto en `DialogContent` hoy dice `"Close"` en inglés; debe pasar a `"Cerrar"` para cumplir 100 % español (cubierto en Task 2).

---

### Task 1: Tokens visuales, tipografías y animaciones base

**Files:**
- Modify: `frontend/index.html`
- Modify: `frontend/src/index.css`

**Interfaces:**
- Consumes: `@import 'tailwindcss';` en `frontend/src/index.css`
- Produces: Tokens `@theme` (`--color-primary`, `--color-primary-foreground`, `--color-secondary`, `--color-secondary-foreground`, `--color-background`, `--color-foreground`, `--color-card`, `--color-card-foreground`, `--color-popover`, `--color-popover-foreground`, `--color-muted`, `--color-muted-foreground`, `--color-accent`, `--color-accent-foreground`, `--color-destructive`, `--color-destructive-foreground`, `--color-border`, `--color-input`, `--color-ring`, `--color-mining-*`, `--color-signal-green*`, `--color-signal-amber*`, `--color-signal-red*`, `--font-sans`, `--font-mono`), utilidades `.animate-fade-up`, `.animate-shimmer`, `.animate-pulse-soft` y reglas `@media (prefers-reduced-motion: reduce)` + `@media print`.

- [ ] **Step 1: Agregar Google Fonts (`Inter` y `JetBrains Mono`) con `display=swap` en `frontend/index.html`**

Agregar `preconnect` a `https://fonts.googleapis.com` y `https://fonts.gstatic.com` (`crossorigin`) y el `<link rel="stylesheet">` de `Inter:wght@400;500;600;700` y `JetBrains+Mono:wght@400;500;600&display=swap`.

- [ ] **Step 2: Definir el sistema completo de tokens, keyframes y reglas base en `frontend/src/index.css`**

En `@theme` declarar:
- Marca `mining`: `950: #07182f`, `900: #0f2e5a`, `800: #153c73`, `700: #1d4f92`, `600: #2563eb`, `100: #e8eef7`, `50: #f4f7fb`.
- Semánticos UI: `background: #f4f6f9`, `foreground: #0f172a`, `card: #ffffff`, `card-foreground: #0f172a`, `popover: #ffffff`, `popover-foreground: #0f172a`, `primary: #0f2e5a`, `primary-foreground: #ffffff`, `secondary: #e8eef7`, `secondary-foreground: #0f2e5a`, `muted: #f1f5f9`, `muted-foreground: #475569`, `accent: #e8eef7`, `accent-foreground: #0f2e5a`, `destructive: #b91c1c`, `destructive-foreground: #ffffff`, `border: #e2e8f0`, `input: #cbd5e1`, `ring: #1d4f92`.
- Semáforo AAA:
  - `signal-green: #15803d`, `signal-green-soft: #ecfdf5`, `signal-green-border: #86efac`
  - `signal-yellow: #b45309`, `signal-amber: #b45309`, `signal-amber-soft: #fffbeb`, `signal-amber-border: #fcd34d`
  - `signal-red: #b91c1c`, `signal-red-soft: #fef2f2`, `signal-red-border: #fca5a5`
- Tipografías: `--font-sans: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;` y `--font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;`.
- Keyframes `fade-up` (`opacity: 0; transform: translateY(8px)` → `opacity: 1; transform: translateY(0)`), `shimmer` y `pulse-soft`, clases utilitarias `.animate-fade-up`, `.animate-shimmer`, `.animate-pulse-soft`.
- Bloque `@media (prefers-reduced-motion: reduce)` anulando animaciones/transiciones y `@media print` limpiando fondo blanco y sombras.

- [ ] **Step 3: Verificar compilación y tests existentes**

Run (en `frontend/`): `npm run build` y `npm run test -- --run`
Expected: build limpio sin warnings de CSS y 167 tests en verde.

- [ ] **Step 4: Commit**

```bash
git add frontend/index.html frontend/src/index.css
git commit -m "feat(ui): agregar tokens empresariales, tipografias y transiciones base"
```

---

### Task 2: Consolidación de primitivas UI (`button`, `card`, `badge`, `input`, `dialog`, `select`, `textarea`)

**Files:**
- Modify: `frontend/src/components/ui/button.tsx`
- Modify: `frontend/src/components/ui/card.tsx`
- Modify: `frontend/src/components/ui/badge.tsx`
- Modify: `frontend/src/components/ui/input.tsx`
- Modify: `frontend/src/components/ui/dialog.tsx`
- Create: `frontend/src/components/ui/select.tsx`
- Create: `frontend/src/components/ui/textarea.tsx`
- Test: `frontend/src/components/ui/primitives.test.tsx`

**Interfaces:**
- Consumes: `cn` de `@/lib/utils`, tokens de Task 1, `@base-ui/react/*`, `class-variance-authority`, `lucide-react`.
- Produces:
  - `Button` (`variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link'`, `size?: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg'`)
  - `Card` (`size?: 'default' | 'sm'`, `interactive?: boolean`), `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`
  - `Badge` (`variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'ghost' | 'link'`)
  - `Input`, `Select`, `Textarea` (estandarizados `h-10` en móvil / `md:h-9`, borde `border-input`, foco `ring-ring/40`, estado `aria-invalid`)
  - `Dialog`, `DialogTrigger`, `DialogPortal`, `DialogClose`, `DialogOverlay`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription` (con botón cerrar `"Cerrar"` en español y transiciones `data-starting-style`/`data-ending-style` + `backdrop-blur-xs`).

- [ ] **Step 1: Escribir tests de primitivas UI (`frontend/src/components/ui/primitives.test.tsx`)**

Testear:
- `Button` renderiza variantes `default` y `destructive` y soporta `disabled`.
- `Card` con `interactive` aplica clases de transición/hover.
- `Select` y `Textarea` reenvían atributos accesibles (`aria-label`, `aria-invalid`, `disabled`).
- `Dialog` abierto muestra título, contenido y botón de cierre accesible `"Cerrar"` (en español, no `"Close"`).

- [ ] **Step 2: Ejecutar el test y verificar que falle**

Run: `npm run test -- --run src/components/ui/primitives.test.tsx`
Expected: FAIL (`Select` y `Textarea` no existen, botón de `Dialog` dice `"Close"`).

- [ ] **Step 3: Actualizar las 5 primitivas y crear `select.tsx` y `textarea.tsx`**

- Reemplazar `import { cn } from "cn"` por `import { cn } from "@/lib/utils"` en `button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `dialog.tsx`.
- En `button.tsx`: agregar `active:scale-[0.98] transition-all duration-150`, altura táctil cómoda (`h-9` default, `h-11` lg para CTAs móviles).
- En `card.tsx`: agregar `shadow-xs border border-border` y prop `interactive?: boolean` (`transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-mining-700/30`).
- En `dialog.tsx`: cambiar `"Close"` a `"Cerrar"`, usar `bg-mining-950/40 backdrop-blur-xs` en overlay y transiciones suaves `transition-all duration-200 data-starting-style:opacity-0 data-ending-style:opacity-0` (+ `scale-95` en popup).
- Crear `select.tsx` (wrapper estilizado de `<select>` con chevron de `lucide-react` y estilos alineados a `Input`) y `textarea.tsx` (wrapper de `<textarea>`).

- [ ] **Step 4: Ejecutar tests y lint**

Run: `npm run test -- --run src/components/ui/primitives.test.tsx` y `npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ui/
git commit -m "feat(ui): consolidar primitivas base y agregar Select y Textarea"
```

---

### Task 3: Componentes empresariales de estado y feedback (`StatusBadge`, `ConfirmDialog`, `AlertBanner`, `EmptyState`, `Skeleton`, `PageHeader`)

**Files:**
- Create: `frontend/src/components/ui/status-badge.tsx`
- Create: `frontend/src/components/ui/confirm-dialog.tsx`
- Create: `frontend/src/components/ui/alert-banner.tsx`
- Create: `frontend/src/components/ui/empty-state.tsx`
- Create: `frontend/src/components/ui/skeleton.tsx`
- Create: `frontend/src/components/ui/page-header.tsx`
- Test: `frontend/src/components/ui/enterprise.test.tsx`

**Interfaces:**
- Consumes: `Button`, `Dialog*` (Task 2), `cn` (`@/lib/utils`), `lucide-react`.
- Produces:
  - `StatusBadge({ status, label?, pulse?, size?, className? })` donde `status: 'VERDE' | 'AMARILLO' | 'ROJO' | 'VIGENTE' | 'PROXIMO' | 'VENCIDO' | 'FALTANTE' | 'VALIDADO' | 'PENDIENTE' | 'OBSERVADO' | 'ACTIVO' | 'INACTIVO'`
  - `ConfirmDialog({ open, onOpenChange, title, description, confirmLabel?, cancelLabel?, variant?: 'default' | 'destructive', loading?, onConfirm })`
  - `AlertBanner({ variant?: 'info' | 'success' | 'warning' | 'error', title?, children, className? })`
  - `EmptyState({ icon: LucideIcon, title, description?, action?, className? })`
  - `Skeleton({ className? })`
  - `PageHeader({ title, subtitle?, icon?, actions?, className? })`

- [ ] **Step 1: Escribir los tests en `frontend/src/components/ui/enterprise.test.tsx`**

Testear:
- `StatusBadge` renderiza etiqueta en español por defecto (`Apto`, `Atención`, `No apto`, `Vigente`, `Próximo a vencer`, `Vencido`, `Validado`, `Pendiente`, `Observado`, `Inactivo`) con ícono SVG y sin emojis.
- `ConfirmDialog` llama `onConfirm` al hacer clic en confirmar, cierra al cancelar, y deshabilita ambos botones cuando `loading={true}` (previene doble envío).
- `AlertBanner` usa `role="alert"` para `error`/`warning` y `role="status"` para `info`/`success`.
- `EmptyState` muestra título, descripción y botón de acción opcional.
- `Skeleton` renderiza con `aria-hidden="true"` y clase `animate-shimmer`.
- `PageHeader` renderiza título `h1`, subtítulo y slot `actions`.

- [ ] **Step 2: Ejecutar test y verificar fallo**

Run: `npm run test -- --run src/components/ui/enterprise.test.tsx`
Expected: FAIL (archivos aún no creados).

- [ ] **Step 3: Implementar los 6 componentes empresariales**

- `status-badge.tsx`: mapa tipado por `status` usando tokens `bg-signal-*-soft text-signal-* border-signal-*-border` e íconos `CheckCircle2`, `Clock`, `AlertTriangle`, `XCircle`, `ShieldCheck`, `ShieldAlert`, `Ban` de `lucide-react` (`strokeWidth={1.75}`), y punto opcional con `.animate-pulse-soft` cuando `pulse={true}`.
- `confirm-dialog.tsx`: compuesto sobre `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter` y `Button`. Muestra ícono contextual (`AlertTriangle` si `destructive`), deshabilita acciones en `loading` y evita doble clic.
- `alert-banner.tsx`: contenedor con borde izquierdo acentuado, ícono `lucide-react` y rol ARIA adecuado.
- `empty-state.tsx`: contenedor centrado punteado suave, ícono dentro de círculo `bg-mining-50 text-mining-800`, texto y slot de acción.
- `skeleton.tsx`: `<div aria-hidden="true" className={cn('rounded-md bg-slate-200/80 animate-shimmer', className)} />`.
- `page-header.tsx`: cabecera flexible con título, subtítulo, ícono opcional en contenedor tintado y acciones alineadas a la derecha.

- [ ] **Step 4: Ejecutar tests y lint**

Run: `npm run test -- --run src/components/ui/enterprise.test.tsx` y `npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ui/
git commit -m "feat(ui): agregar StatusBadge, ConfirmDialog, AlertBanner, EmptyState, Skeleton y PageHeader"
```

---

### Task 4: Tabla empresarial (`Table`) y sistema de notificaciones (`ToastProvider` / `useToast`)

**Files:**
- Create: `frontend/src/components/ui/table.tsx`
- Create: `frontend/src/components/ui/toast.tsx`
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/components/ui/table.test.tsx`
- Test: `frontend/src/components/ui/toast.test.tsx`

**Interfaces:**
- Consumes: `cn` (`@/lib/utils`), `lucide-react`, tokens de Task 1.
- Produces:
  - `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableCaption` en `src/components/ui/table.tsx`
  - `ToastProvider({ children })` y `useToast(): { toast: (opts: { title: string; description?: string; variant?: 'info' | 'success' | 'error'; durationMs?: number }) => void }` en `src/components/ui/toast.tsx` (con fallback no-op seguro fuera del provider).

- [ ] **Step 1: Escribir tests de `Table` y `Toast`**

- `table.test.tsx`: renderiza tabla con encabezados, filas y caption semántico accesible.
- `toast.test.tsx`:
  - Dentro de `ToastProvider`, `toast({ title: 'Guardado', variant: 'success' })` muestra la notificación en región accesible y permite cerrarla manualmente.
  - Fuera de `ToastProvider`, `useToast().toast(...)` no lanza error (fallback seguro para tests aislados).

- [ ] **Step 2: Ejecutar tests y verificar fallo**

Run: `npm run test -- --run src/components/ui/table.test.tsx src/components/ui/toast.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implementar `table.tsx`, `toast.tsx` y conectar `ToastProvider` en `App.tsx`**

- `table.tsx`: contenedor con `overflow-x-auto rounded-xl border border-border bg-card shadow-xs`, cabecera `bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-muted-foreground`, filas con `transition-colors hover:bg-mining-50/60`.
- `toast.tsx`: contexto React + stack fijo `bottom-20 right-4 sm:bottom-5` con `aria-live="polite"`, auto-cierre configurable (default 4000 ms), botón cerrar `"Cerrar notificación"`, íconos `CheckCircle2`/`AlertCircle`/`Info` y animación `.animate-fade-up`.
- En `App.tsx`: envolver `<Routes>` con `<ToastProvider>`.

- [ ] **Step 4: Ejecutar tests de tabla, toast y suite completa**

Run: `npm run test -- --run` y `npm run lint`
Expected: PASS (todos los tests existentes + nuevos en verde).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ui/table.tsx frontend/src/components/ui/toast.tsx frontend/src/components/ui/table.test.tsx frontend/src/components/ui/toast.test.tsx frontend/src/App.tsx
git commit -m "feat(ui): agregar Table empresarial y ToastProvider con useToast"
```

---

### Task 5: Modernización del Shell Móvil PWA (`Header`, `BottomNav`, `OfflineIndicator`, `RelojVivo`, `InstallButton`, `AppLayout`)

**Files:**
- Modify: `frontend/src/components/layout/RelojVivo.tsx`
- Modify: `frontend/src/components/layout/InstallButton.tsx`
- Modify: `frontend/src/components/layout/OfflineIndicator.tsx`
- Modify: `frontend/src/components/layout/Header.tsx`
- Modify: `frontend/src/components/layout/BottomNav.tsx`
- Modify: `frontend/src/components/layout/AppLayout.tsx`
- Test: `frontend/src/components/layout/AppLayout.test.tsx`

**Interfaces:**
- Consumes: `Button` (Task 2), tokens y `.animate-fade-up` / `.animate-pulse-soft` (Task 1), `useAuth`, `useOffline`, `useOfflineSync`, `useAlertas`, `BadgeNoLeidas`, `lucide-react`.
- Produces:
  - `RelojVivo({ className?, conFecha?, conPulso? })` (mantiene compatibilidad total con llamadas actuales).
  - Shell móvil `AppLayout` actualizado con barra superior institucional, banner offline con íconos vectoriales, transición de ruta `animate-fade-up` y `BottomNav` con objetivos táctiles ≥ 48 px.

- [ ] **Step 1: Escribir `frontend/src/components/layout/AppLayout.test.tsx`**

Testear que `AppLayout` renderiza `Header` con marca `"Legajo Minero"` y nombre del usuario, el contenido del `Outlet`, y `BottomNav` con los 5 enlaces (`Inicio`, `Documentos`, `Alertas`, `QR`, `Perfil`).

- [ ] **Step 2: Modernizar los componentes de `src/components/layout/`**

- `RelojVivo.tsx`: agregar `tabular-nums` por defecto y prop opcional `conPulso?: boolean` (muestra un punto verde/azul suave con `.animate-pulse-soft` junto a la hora).
- `InstallButton.tsx`: agregar ícono `Download` (`size={14}`), estilo traslúcido elegante sobre header azul (`bg-white/10 text-white border-white/25 hover:bg-white/20`), manteniendo exactamente el texto `"Instalar app"` / `"Instalando…"`.
- `OfflineIndicator.tsx`: incorporar íconos `WifiOff` (offline) y `AlertTriangle` (errorFecha) con tipografía limpia y animación `.animate-fade-up`, manteniendo exactamente `role="alert"` en `errorFecha` y los textos `"Sin conexión — modo solo lectura"` y `"Última sync"`.
- `Header.tsx`: cabecera `bg-mining-900` con borde inferior sutil `border-white/10`, ícono `ShieldCheck` en contenedor tintado, nombre del usuario, `RelojVivo` en píldora monoespaciada (`bg-white/10 px-2.5 py-1 rounded-full`) e `InstallButton`.
- `BottomNav.tsx`: barra fija inferior con `bg-white/95 backdrop-blur-md border-t border-border shadow-[0_-4px_16px_rgba(15,46,90,0.06)]`, ítems `min-h-13 active:scale-95 transition-all`, indicador superior activo en `bg-mining-900`, íconos `strokeWidth={1.75}` y `BadgeNoLeidas`.
- `AppLayout.tsx`: fondo `bg-background` y contenedor principal `<main>` con `animate-fade-up` (key por `location.pathname` para transición suave al cambiar de vista).

- [ ] **Step 3: Ejecutar tests de layout e integración offline/dashboard**

Run: `npm run test -- --run src/components/layout/ src/test/integration/`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/layout/
git commit -m "feat(ui): modernizar shell movil PWA, Header, BottomNav y OfflineIndicator"
```

---

### Task 6: Modernización del Shell Empresarial de RRHH (`AdminLayout`) y cierre de Etapa 1

**Files:**
- Modify: `frontend/src/components/admin/AdminLayout.tsx`
- Modify: `frontend/src/components/admin/AdminLayout.test.tsx`

**Interfaces:**
- Consumes: `Button` (Task 2), tokens y transiciones (Task 1), `useAuth`, `lucide-react` (`ShieldCheck`, `Users`, `FileCog`, `DatabaseBackup`, `ScanLine`, `LogOut`, `Menu`, `X`).
- Produces: `AdminLayout` empresarial con sidebar único responsive (fijo en `lg:`, drawer deslizable con backdrop en `< lg`), topbar contextual y `print:hidden` en toda la navegación.

- [ ] **Step 1: Agregar test del menú móvil colapsable en `AdminLayout.test.tsx`**

Agregar un caso que verifique que el botón `"Abrir menú"` alterna el estado `aria-expanded` del sidebar y que existe un único enlace `"Padrón"`, `"Tipos de documento"` y `"Backups"` en el DOM.

- [ ] **Step 2: Rediseñar `frontend/src/components/admin/AdminLayout.tsx`**

- Estructura flex en escritorio (`min-h-screen bg-background lg:flex`).
- **Un único `<aside>`** (`bg-mining-950 text-white print:hidden`): fijo en `lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:translate-x-0`, y drawer animado (`fixed inset-y-0 left-0 z-40 w-64 transition-transform duration-200`) en móvil controlado por estado `menuAbierto`, con overlay `bg-mining-950/40 backdrop-blur-xs lg:hidden` al abrirse.
- Contenido del `<aside>`:
  - Marca con `ShieldCheck` + `"Legajo Minero"` + subtítulo `"Panel RRHH"`.
  - Navegación principal con `NavLink`: `Padrón` (`/admin`, `end`, `Users`), `Tipos de documento` (`/admin/tipos`, `FileCog`), `Backups` (`/admin/backups`, `DatabaseBackup`) — cada ítem con transición suave y barra lateral/fondo activo `bg-white/15 text-white`.
  - Separador + enlace secundario a `/garita` (`Verificador Garita`, `ScanLine`).
  - Footer del sidebar con nombre del administrador (`usuario.nombreCompleto`) y botón `"Cerrar sesión"` (`LogOut`).
- Topbar móvil (`lg:hidden print:hidden`) con botón hamburguesa (`aria-label="Abrir menú"`, `aria-expanded={menuAbierto}`) y título `"Panel RRHH"`.
- `<main>` con `flex-1` y wrapper `<div key={location.pathname} className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 animate-fade-up">`.

- [ ] **Step 3: Verificación completa de Etapa 1**

Run (en `frontend/`):
- `npm run lint`
- `npm run test -- --run`
- `npm run build`
Expected: 0 errores de lint, 100 % de tests en verde (167 existentes + nuevos de Etapa 1) y build PWA limpio.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/admin/AdminLayout.tsx frontend/src/components/admin/AdminLayout.test.tsx
git commit -m "feat(ui): modernizar AdminLayout con sidebar empresarial responsive"
```
