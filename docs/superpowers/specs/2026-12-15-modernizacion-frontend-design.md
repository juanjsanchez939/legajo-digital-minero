# Diseño de Modernización del Frontend en Etapas — "Legajo en el bolsillo"

**Fecha:** 2026-12-15  
**Alcance:** Rediseño visual y de experiencia (nivel empresarial) sobre el frontend existente en `frontend/`  
**Estado:** Completado (Etapas 1–5 y mejoras adicionales integradas en `main`)

---

## 1. Intención y Por Qué

El frontend actual de **Legajo Digital Minero** (`React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + @base-ui/react + lucide-react + vite-plugin-pwa`) ya tiene toda la lógica funcional, la integración con la API, el modo offline (`IndexedDB`), el reloj vivo anti-captura y **167 tests pasando** (Vitest + React Testing Library + MSW).

Sin embargo, la capa visual fue construida de forma utilitaria y sin un diseño integral:
- [index.css](file:///c:/Users/juan/Desktop/legajo-digital-minero/frontend/src/index.css) define apenas una decena de variables, mientras que las primitivas en `src/components/ui/` (`button.tsx`, `card.tsx`, `badge.tsx`, `dialog.tsx`, `input.tsx`) referencian tokens semánticos (`bg-primary`, `bg-card`, `border-border`, `text-muted-foreground`, `bg-destructive`) que hoy no están declarados.
- Las pantallas mezclan colores hexadecimales sueltos (`bg-[#0f2e5a]`), emojis como indicadores de estado (`🟢`, `🟠`), textos planos de carga (`Cargando…`) y controles nativos sin jerarquía visual consistente.
- Existen dos experiencias muy distintas que deben sentirse parte de un mismo producto empresarial:
  1. **App móvil PWA del trabajador + Garita:** billetera digital de acreditación minera usada en campo (alta montaña, luz solar directa, posible uso con guantes, señal inestable).
  2. **Panel Web de RRHH (`/admin`):** consola empresarial de gestión y auditoría en escritorio/tablet.

El objetivo es **modernizar todo el frontend a nivel empresarial en 5 etapas incrementales**, preservando intactas las reglas de negocio, los contratos de API, el modo offline y la suite de tests.

---

## 2. Objetivos, No-Objetivos y Anti-Objetivos

### Objetivos
- Elevar la estética y usabilidad a un estándar empresarial coherente entre web de escritorio (RRHH) y PWA móvil (Trabajador y Garita).
- Evolucionar la identidad de [prototipo.png](file:///c:/Users/juan/Desktop/legajo-digital-minero/prototipo.png) (azul minero profundo, superficies limpias y semáforo de aptitud protagonista) hacia un sistema de diseño formal.
- Entregar el trabajo en **5 etapas verificables**, donde al cierre de cada etapa la app compila (`npm run build`), pasa `npm run lint` y mantiene el 100 % de los tests en verde (`npm run test -- --run`).
- Mantener el bundle liviano para conexiones móviles débiles en alta montaña.

### No-Objetivos
- No modificar endpoints del backend, reglas de negocio ni el esquema de `IndexedDB`.
- No agregar nuevas historias de usuario fuera de las 18 ya implementadas.
- No introducir modo oscuro en esta primera versión (decisión del diseñador: el uso principal en garita/alta montaña al sol y la impresión de nóminas RRHH priorizan un tema claro de alto contraste; queda preparado a nivel tokens para futuro).
- No migrar a librerías UI pesadas (MUI, Ant Design, Chakra).

### Anti-Objetivos (lo que haría fracasar el rediseño aunque funcione)
- Perder legibilidad del semáforo (`VERDE` / `AMARILLO` / `ROJO`) o del reloj vivo anti-captura por priorizar decoración sobre contraste.
- Romper el modo offline de solo lectura (`AuthGuard` + `OfflineContext` + `IndexedDB`).
- Romper la impresión de nómina en `/admin` (`print:hidden` / vista imprimible).
- Introducir animaciones pesadas o librerías que degraden el rendimiento en celulares de gama media o rompan los tests con `jsdom`.
- Dejar pantallas con estéticas inconsistentes entre sí (ej. login moderno y panel RRHH viejo, o viceversa).

---

## 3. Restricciones Técnicas y de Negocio

- **Stack fijo:** `React 19`, `Vite 8`, `TypeScript`, `Tailwind CSS v4`, `@base-ui/react`, `class-variance-authority`, `lucide-react`, `qrcode.react`, `vite-plugin-pwa`.
- **Reglas inquebrantables de [PLAN_MAESTRO.md](file:///c:/Users/juan/Desktop/legajo-digital-minero/PLAN_MAESTRO.md):**
  - Reloj vivo con segundos siempre visible en Dashboard y pantalla QR (anti-captura).
  - Indicador explícito de estado de conexión (`En línea` / `Modo offline`) y última sincronización.
  - En Garita (`/verificacion/:qrToken` y `/garita`), el DNI se muestra parcialmente enmascarado y nunca se exponen archivos PDF/imágenes originales; trabajador inactivo muestra estado `ROJO — NO HABILITADO` de inmediato.
  - Textos 100 % en español (`Vigente`, `Próximo a vencer`, `Vencido`, `Pendiente`, `Observado`, `Validado`, `Apto`, `Atención`, `No apto`).
- **Compatibilidad de tests:** los 167 tests existentes consultan por roles ARIA, labels, textos y `data-testid` (`barra-estado`, etc.). Todo componente rediseñado debe preservar la semántica accesible (`role`, `aria-label`, etiquetas asociadas a inputs) y actualizar/agregar tests solo cuando cambie un comportamiento o estructura de forma intencional.
- **Tipografía offline-safe:** si se carga una fuente web (ej. `Plus Jakarta Sans` / `Inter` / `JetBrains Mono` para reloj y DNI), debe definirse con fallback del sistema inmediato (`font-display: swap`) y sin bloquear el render sin internet.

---

## 4. Enfoques Evaluados y Decisión

| Enfoque | Descripción | Ventajas | Costos / Riesgos |
|---|---|---|---|
| **A — Design System primero + 4 etapas verticales por área** *(Elegido)* | Etapa 1 construye tokens, kit `components/ui/` y layouts (`AppLayout`, `AdminLayout`); Etapas 2–4 modernizan cada dominio completo; Etapa 5 hace pulido y QA final. | Coherencia visual total entre PWA y Panel RRHH; cero retrabajo; cada etapa cierra verde en CI. | Etapa 1 es estructural antes de ver todas las pantallas renovadas. |
| **B — Pantalla por pantalla por prioridad de demo** | Rediseñar Dashboard/QR/Garita primero y extraer componentes sobre la marcha hasta llegar a RRHH. | Impacto visual rápido en el Dashboard del trabajador. | Inconsistencias entre móvil y escritorio; refactor forzado al llegar a tablas y modales de RRHH. |
| **C — Adoptar librería UI externa pesada (MUI / Ant Design)** | Reemplazar `@base-ui/react` + Tailwind en `components/ui/` por un kit cerrado. | Tablas y formularios de RRHH rápidos de armar. | Engorda el bundle PWA, choca con Tailwind v4 y los 167 tests, y produce estética genérica. |

**Decisión acordada con el usuario:** **Enfoque A**.

---

## 5. Dirección Visual Empresarial (Propuesta del Diseñador)

- **Estética:** *"Industrial Precision & Digital Wallet"* — sobria, confiable, institucional y nítida. Evita degradados llamativos o glassmorphism excesivo; prioriza contraste alto, jerarquía tipográfica clara, tarjetas con bordes sutiles (`1px`) y sombras suaves en capas.
- **Paleta de marca (evolución de `prototipo.png`):**
  - Primario corporativo: escala `mining` (`#07182f` a `#1d4f92`, con `#0f2e5a` como ancla institucional).
  - Neutros arquitectónicos: superficie base `#f4f6f9`, tarjetas `#ffffff`, bordes `#e2e8f0`, texto principal `#0f172a`, secundario `#475569`.
  - Acento operativo (acciones secundarias / foco): azul acero `#2563eb` / `#1d4f92`.
  - Semáforo con 3 niveles por estado (sólido, fondo suave y borde/texto AAA):
    - **Verde (`APTO` / `VIGENTE`):** `#15803d` / `#ecfdf5` / `#86efac`.
    - **Amarillo (`ATENCIÓN` / `PRÓXIMO` / `PENDIENTE`):** `#b45309` / `#fffbeb` / `#fcd34d` (ámbar legible sobre blanco, evitando amarillo puro ilegible).
    - **Rojo (`NO APTO` / `VENCIDO` / `OBSERVADO` / `INACTIVO`):** `#b91c1c` / `#fef2f2` / `#fca5a5`.
- **Tipografía:**
  - Interfaz general: `Inter` con `tabular-nums` en contadores, fechas y tablas.
  - Datos técnicos (reloj anti-captura, DNI, códigos): `JetBrains Mono` / monoespaciada con `tabular-nums`.
  - **Carga de fuentes (decisión del diseñador):** carga desde Google Fonts en `index.html` con `display=swap` y fallback inmediato al stack del sistema (`system-ui`, `ui-monospace`), sin agregar dependencias npm ni engordar el precache del Service Worker. Así la PWA se mantiene liviana y nunca bloquea el render en modo offline.
- **Iconografía:** únicamente `lucide-react` con trazo consistente (`strokeWidth={1.75}`), eliminando emojis (`🟢`, `🟠`, etc.) de la interfaz operativa. Los íconos acompañan navegación, estados del semáforo, KPIs, acciones de tabla, encabezados de sección y estados vacíos, usando contenedores suaves (fondos tintados `mining` o semáforo) para dar jerarquía visual.
- **Efectos y transiciones (GPU-accelerated, livianos y accesibles):**
  - Definidos con utilidades de Tailwind v4, keyframes en `index.css` y estados nativos de `@base-ui/react` (`data-starting-style` / `data-ending-style`), sin librerías pesadas de animación para cuidar el bundle PWA.
  - **Entrada de pantallas y secciones:** transición sutil de opacidad y desplazamiento vertical (`fade-up`, ~180–220 ms, `ease-out`).
  - **Modales, drawers y menús:** backdrop con `backdrop-blur-xs` y transición suave de opacidad + escala (`0.97 → 1`).
  - **Microinteracciones:** elevación y realce de borde en hover para tarjetas interactivas y filas de tabla, respuesta táctil (`active:scale-[0.98]`) en botones y `BottomNav`, efecto *shimmer* en `Skeleton`, y pulso sutil en el indicador en vivo de conexión / semáforo activo.
  - **Respeto a accesibilidad:** todas las animaciones y transiciones se desactivan o reducen automáticamente bajo `@media (prefers-reduced-motion: reduce)` y animan solo `transform` y `opacity` (60 fps en móviles).

---

## 6. División en 5 Etapas

### Etapa 1 — Fundaciones, Design System y Shells de Navegación
**Objetivo:** establecer el lenguaje visual único y los contenedores base sin romper ninguna pantalla actual.

- **Tokens y estilos globales (`src/index.css` y `index.html`):**
  - Declarar el sistema completo de variables CSS / `@theme` de Tailwind v4 para que todos los tokens usados por `components/ui/` (`primary`, `secondary`, `muted`, `accent`, `destructive`, `card`, `border`, `input`, `ring`) más la escala `mining` y los tokens de semáforo (`signal-green-*`, `signal-amber-*`, `signal-red-*`) funcionen de forma nativa.
  - Configurar estilos base de impresión (`@media print`) limpios, `tabular-nums` para datos numéricos, y keyframes reutilizables de transición (`fade-up`, `shimmer`, `pulse-soft`) con soporte `prefers-reduced-motion`.
- **Kit de componentes base (`src/components/ui/`):**
  - Auditar y consolidar `button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `dialog.tsx` (unificando el helper `cn` de `@/lib/utils` para evitar inconsistencias con el paquete `cn`).
  - Incorporar componentes faltantes de nivel empresarial: `StatusBadge` (semáforo y estados de revisión con ícono + texto), `ConfirmDialog` (sobre `@base-ui/react` para reemplazar todos los `window.confirm()` nativos en acciones destructivas/sensibles), `Skeleton`, `EmptyState`, `AlertBanner`, `PageHeader`, `Select` / `Textarea`, `Table` (base responsive) y `Toast` / feedback inline estandarizado.
- **Layouts principales:**
  - `AppLayout` + `Header` + `BottomNav` + `OfflineIndicator` + `RelojVivo`: cabecera limpia con avatar/identidad, barra offline integrada sin salto de layout, y barra inferior móvil con áreas táctiles grandes (≥ 48 px, pensada para guantes) e indicador de alertas sin leer.
  - `AdminLayout`: migración de barra superior simple a **sidebar colapsable en escritorio + drawer/barra móvil**, cabecera con breadcrumb/contexto de sección, identidad del administrador y acceso directo a vista Garita o cierre de sesión (todo con `print:hidden`).
- **Criterio de cierre:** `npm run build`, `npm run lint` y los 167+ tests en verde.

---

### Etapa 2 — Acceso Corporativo y Garita Pública
**Objetivo:** dar una primera impresión institucional impecable en el ingreso y convertir Garita en una herramienta de control instantánea.

- **Acceso (`/login`, `/registro`, `/recuperar`):**
  - Layout split-screen en escritorio (panel izquierdo de marca institucional con propuesta de valor y sello de acreditación minera; panel derecho con formulario limpio) y tarjeta centrada en móvil.
  - Validaciones visuales claras por campo, visibilidad de contraseña, manejo elegante de bloqueo por intentos fallidos (`HU-02`) y bloque de consentimiento Ley 25.326 bien estructurado en `/registro`.
  - Acceso directo discreto al verificador de Garita (`/garita`) desde `/login`.
- **Garita Pública (`/garita` y `/verificacion/:qrToken`):**
  - `/garita`: buscador de DNI de alto contraste, tipografía grande, teclado numérico (`inputMode="numeric"`), feedback inmediato de error/no encontrado y estado de carga con skeleton.
  - `/verificacion/:qrToken` y `CredencialVerificacion`: diseño tipo **credencial oficial de acreditación** con encabezado de color de semáforo inequívoco (`APTO` / `ATENCIÓN` / `NO APTO` / `INACTIVO`), foto y nombre del trabajador, especialidad, DNI enmascarado en monoespaciada, fecha/hora exacta de verificación y listado compacto de documentos con `StatusBadge`.
- **Criterio de cierre:** flujos públicos y de auth verificados en móvil y escritorio + tests y build en verde.

---

### Etapa 3 — PWA del Trabajador ("Billetera en el Bolsillo")
**Objetivo:** llevar la experiencia móvil del operario al nivel de una billetera digital moderna, evolucionando [prototipo.png](file:///c:/Users/juan/Desktop/legajo-digital-minero/prototipo.png).

- **Dashboard (`/dashboard`):**
  - Barra compacta de estado de conexión (`En línea` / `Offline`) + `RelojVivo` con segundos en tipografía monoespaciada.
  - `TarjetaSemaforo` protagonista (inspirada en `prototipo.png` pero con acabado enterprise moderno: anillo/emblema limpio, estado principal, motivo claro y última sincronización).
  - `ContadoresRapidos` como mini-KPIs escaneables (`Vigentes`, `Próximos / Revisión`, `Vencidos / Faltantes`).
  - CTA principal de carga de documento + `ListaPrioritaria` accionable + `ResumenDocumental` con filas escaneables y `StatusBadge`.
- **Documentos (`/documentos`, `ModalCargaDocumento`, `VisorArchivo`):**
  - Filtros rápidos por estado/categoría y tarjetas claras por documento obligatorio/opcional.
  - Modal/sheet de carga mejorado con zona de arrastre / selección de archivo o cámara, vista previa del archivo elegido, indicador de límite 5 MB (JPG/PNG/PDF) y opción clara "Sin vencimiento".
  - `VisorArchivo` con toolbar limpia (zoom/descarga/cierre) y manejo limpio de PDFs e imágenes.
- **Credencial QR (`/qr`):**
  - Tarjeta tipo pase/wallet de alto contraste sobre fondo oscuro/institucional para facilitar lectura de cámara en garita, QR en contenedor blanco puro con margen de seguridad (*quiet zone*), reloj vivo anti-captura prominente y datos resumidos del titular.
- **Alertas (`/alertas`) y Perfil (`/perfil`):**
  - Bandeja de alertas agrupada con distinción visual clara entre leídas/no leídas, acciones rápidas ("Marcar todas como leídas") y `EmptyState` cuidado.
  - Perfil estructurado por bloques (Datos personales con DNI claramente marcado como solo lectura, Foto de perfil, Seguridad y cierre remoto de sesiones `HU-04`, e instalación de PWA).
- **Criterio de cierre:** toda la experiencia móvil del trabajador (online y offline) verificada + tests y build en verde.

---

### Etapa 4 — Panel Web Empresarial de RRHH (`/admin`)
**Objetivo:** transformar `/admin` en una consola administrativa moderna de alta densidad informativa y lectura cómoda.

- **Padrón (`/admin`, `TarjetasPadron`, `TablaPadron`):**
  - Fila superior de KPIs ejecutivos (Total, Aptos, Atención, No Aptos / Pendientes de revisión) con indicadores visuales sobrios.
  - Barra de herramientas unificada: búsqueda con debounce, pills de filtro rápido (`Todos`, `Verde`, `Amarillo`, `Rojo`, `Pendientes`, `Inactivos`), botón de exportar CSV e imprimir nómina.
  - Tabla empresarial en escritorio (cabecera fija, filas con hover sutil, avatar + nombre + DNI monoespaciado, `StatusBadge`, acciones claras y paginación limpia) + vista de tarjetas optimizada en pantallas pequeñas.
  - Hoja de estilos de impresión verificada para la nómina imprimible.
- **Detalle del Legajo (`/admin/trabajadores/:id` y modales `ModalObservar`, `ModalNotificar`, `ModalCargaDelegada`):**
  - Vista 360° con cabecera de identidad del trabajador, semáforo actual, estado laboral y barra de acciones administrativas (Notificar, Carga delegada, Resetear contraseña, Activar/Dar de baja, Gestión de rol).
  - Lista de documentos optimizada para auditoría rápida: vista previa inmediata + botones claros de `Validar` y `Observar` con motivo estructurado.
- **Catálogo de Tipos (`/admin/tipos`, `ModalTipoDocumento`) y Backups (`/admin/backups`):**
  - Tablas limpias con badges de obligatoriedad/vencimiento/estado activo y modales consistentes.
  - Consola de backups con tarjetas de estado, tabla de copias descargables, verificación de restore (`pg_restore`) y sección diferenciada para archivos históricos ZIP de retención (> 2 años).
- **Criterio de cierre:** todas las pantallas de `/admin` verificadas en escritorio y tablet + tests y build en verde.

---

### Etapa 5 — Pulido Enterprise, Accesibilidad y QA Final
**Objetivo:** cerrar detalles que separan una buena UI de un producto listo para producción y defensa de tesis.

- **Estados y microinteracciones:** reemplazar cualquier texto `"Cargando…"` remanente por `Skeleton` proporcionales, unificar mensajes de error/confirmación (`AlertBanner` / `Toast`) y transiciones suaves respetando `prefers-reduced-motion`.
- **Accesibilidad y campo:** auditoría de contraste (WCAG AA/AAA en semáforos y botones principales), navegación por teclado y foco visible (`focus-visible`) en modales y formularios, y objetivos táctiles ≥ 44–48 px en vistas móviles.
- **Verificación integral:** recorrido visual en viewports móvil (375 px), tablet (768 px) y escritorio (1280+ px), verificación de modo offline en PWA, impresión en `/admin`, `npm run lint`, `npm run test -- --run` y `npm run build` (incluyendo tamaño del bundle y generación del Service Worker).

---

## 7. Decisiones Tomadas vs. Queda a Criterio del Implementador

### Decisiones fijadas
- **Por el usuario:** modernizar el frontend existente a nivel empresarial (web + app PWA) siguiendo el **Enfoque A** (Design System primero + 4 etapas incrementales), con uso destacado de íconos vectoriales, efectos visuales cuidados y transiciones suaves.
- **Por el diseñador (sujetas a ajuste del usuario):**
  - Tema claro corporativo de alto contraste (sin dark mode en esta fase).
  - Evolución de la paleta azul minero de [prototipo.png](file:///c:/Users/juan/Desktop/legajo-digital-minero/prototipo.png) + ámbar legible en lugar de amarillo puro sobre blanco.
  - `AdminLayout` con sidebar colapsable en escritorio y drawer/navegación compacta en móvil.
  - Reemplazo total de emojis operativos por íconos `lucide-react`.
  - Carga de tipografías (`Inter` + `JetBrains Mono`) vía Google Fonts con `display=swap` y fallback del sistema (sin dependencias extra ni peso adicional en el precache PWA).
  - Reemplazo de `window.confirm()` nativos en acciones sensibles/destructivas (Etapas 3 y 4) por `ConfirmDialog` propio sobre `@base-ui/react`, actualizando los tests que hoy stubbean `window.confirm`.

### Queda a criterio del implementador en cada etapa
- Clases exactas de espaciado, sombras y radios dentro de la escala definida en la Etapa 1.
- Estrategia interna de organización de subcomponentes dentro de cada carpeta de dominio (`components/dashboard`, `components/admin`, etc.).
- Elección puntual entre modal centrado o bottom-sheet móvil en los diálogos de la PWA, manteniendo compatibilidad con `@base-ui/react` y los tests.
- Si cada etapa se entrega en una rama/PR separada (`feat/ui-etapa-1-...` a `feat/ui-etapa-5-...`) o secuencialmente en una rama de trabajo, según el flujo Git que prefiera el usuario al iniciar la implementación.

---

## 8. Cierre de Implementación

Todas las etapas planificadas quedaron integradas en `main` con **44 suites / 194 tests frontend en verde**:
- **Etapa 1:** Design System empresarial, tokens Tailwind v4, primitivas `@base-ui/react` y shells (`AppLayout` y `AdminLayout`).
- **Etapa 2:** Acceso corporativo split-screen y Garita pública de alto contraste.
- **Etapa 3:** PWA del trabajador (Dashboard wallet, Documentos, QR, Alertas y Perfil).
- **Etapa 4:** Panel Web Empresarial de RRHH (Padrón, Legajo 360°, Tipos de documento y Backups).
- **Etapa 5:** Pulido enterprise, accesibilidad de teclado y code-splitting PWA.
- **Mejoras adicionales integradas:** *Andean Operations Console* en RRHH, escáner QR con cámara en vivo e imagen en `/garita`, acceso separado por rol (`/login` y `/admin/login`), alta de trabajadores exclusiva por RRHH y página `/restablecer` para completar `HU-03`.
