# Parte 3 — Módulo RRHH, alertas, backups y retención (diseño)

**Fecha:** 2026-12-10
**Estado:** aprobado por el responsable
**Rama:** `feat/parte-3-rrhh-alertas` (desde `feat/parte-2-documentos-semaforo-garita`)
**Spec funcional:** `specs/PARTE_3_MODULO_RRHH_Y_ALERTAS.md`

## 1. Intención

Completar el backend para el rol Administrador (RRHH), el centro de alertas del
trabajador, el job diario de vencimientos y el ciclo de backups/retención. Al
terminar, un administrador puede operar el padrón y los legajos completos, y el
sistema genera alertas sin duplicarlas aunque se reinicie.

## 2. Objetivos

- Padrón paginado con filtros, semáforo en tiempo real, métricas y CSV.
- Legajo completo con auditoría de acceso RRHH (`PANEL_RRHH`).
- Alta/promoción/revocación de administradores, baja laboral y reset asistido.
- Revisión documental, notificación manual y carga delegada por RRHH.
- ABM del catálogo de tipos de documento.
- Alertas in-app del trabajador y job diario idempotente en 15/7/3/0 días.
- Backup real con `pg_dump`, fallback EF, descarga, verificación y webhook.
- Archivado ZIP de documentación histórica (>2 años, solo inactivos).

## 3. No objetivos

- Frontend/PWA (Parte 4) y panel visual (Parte 5).
- S3/SFTP: la copia fuera del VPS se cubre con descarga autenticada + webhook.
- Push/FCM real: las alertas "push" son filas in-app.
- Reemplazar el esquema de JWT/sesiones de la Parte 1.

## 4. Restricciones

- .NET 10, EF Core 10, PostgreSQL 16, xUnit, el harness de tests existente.
- `main` recibe cambios por PR; se trabaja en rama `feat/`.
- Tests de integración contra PostgreSQL real en `localhost:5433`.
- Cifrado AES-256 transparente ya configurado para teléfono, mensajes y
  observaciones.
- La zona horaria de negocio es San Juan (`ZonaHoraria.Hoy()`).

## 5. Alternativas consideradas

1. **Un solo controlador y servicio "Admin" monolítico.**
   Menos archivos, pero concentra padrón, documentos, catálogo y backups; difícil
   de revisar y testear. Descartada.
2. **Un proyecto/API separada para RRHH.**
   Aísla responsabilidades, pero duplica autenticación y despliegue sin beneficio
   para una tesis de una sola empresa. Descartada.
3. **Servicios por responsabilidad + controladores finos (elegida).**
   `AdminService` (padrón/roles/legajo/CSV), `NotificacionService`,
   `AlertaService`, `AlertaVencimientoService`, `BackupService` y
   `RetencionDocumentalService`. Sigue el patrón existente de
   `AuthService`/`DocumentoService` y permite tests unitarios del job y del
   archivado sin HTTP.

## 6. Decisiones

### 6.1 Alertas

- Umbrales oficiales: **15, 7, 3 y 0** días.
- En cada corrida se actualiza `documento.estado` sin tocar
  `fecha_actualizacion` (para no romper la idempotencia).
- Si el job estuvo caído, se genera **solo el umbral más urgente alcanzado** que
  no tenga alerta automática desde `fecha_actualizacion`. Ejemplo: a 6 días se
  emite el umbral 7; no se emiten 15 y 7 juntos.
- Una notificación automática crea una fila `PUSH` (in-app) y, si el trabajador
  acepta emails, una fila `EMAIL` y el envío. La idempotencia se evalúa por
  documento + umbral + origen, considerando cualquier fila automática.
- La bandeja in-app lista `PUSH` y `DASHBOARD`; las filas `EMAIL` son registro
  de envío y no se muestran para evitar duplicados.
- El job corre al iniciar y cada 24 h (`Alertas:IntervaloHoras`), desactivable
  con `Alertas:BackgroundEnabled=false` (tests).

### 6.2 Auditoría RRHH

- Abrir el legajo registra `PANEL_RRHH` con `id_documento = null`.
- Descargar un documento ajeno desde el panel registra `PANEL_RRHH` con
  `id_documento`. La descarga propia del trabajador no genera auditoría RRHH.
- Si la auditoría no se puede persistir, la operación falla (no se sirve el
  archivo), porque es una obligación legal.

### 6.3 Seguridad y roles

- Todos los endpoints `/api/admin/*` exigen rol `ADMINISTRADOR`; un trabajador
  recibe 403.
- Un administrador no puede cambiarse el rol a sí mismo; así nunca se queda el
  sistema sin administradores.
- Cambiar rol, dar de baja o resetear contraseña invalida las sesiones activas
  (refresh tokens). El access token vive hasta 30 min, igual que en Parte 1.
- El reset asistido genera una clave temporal legible, la devuelve una sola vez
  y no permite resetear la propia cuenta por esa vía.
- El CSV neutraliza fórmulas de Excel (`=`, `+`, `-`, `@`) anteponiendo `'`.

### 6.4 Backups y retención

- `pg_dump` se resuelve por `Backup:PgDumpPath` o `PATH`; si no está o falla, se
  exporta un snapshot JSON por EF y se valida su lectura.
- El archivo se guarda en `Storage:BackupsPath` (por defecto
  `./storage/backups`), se registra tamaño real y `exitoso`.
- Verificación: `pg_restore --list` para formato custom o validación de
  encabezado/JSON; nunca restaura sobre la base activa.
- Webhook externo opcional (`Backup:ExternalBackupWebhookUrl`) recibe el archivo
  por multipart; su fallo no invalida el backup local.
- Retención: solo usuarios `activo = false` con última actividad >730 días y
  documentos vencidos hace >730 días. Se empaquetan en un ZIP bajo
  `backups/archivo_historico/` y `ruta_archivo` pasa a
  `ARCHIVADO_ZIP:{nombre}.zip`; nunca se borra sin respaldo ni se toca un
  trabajador activo.

### 6.5 Rendimiento

- El padrón se calcula en memoria sobre los trabajadores filtrados (500 usuarios
  entra holgado en <3 s). Se agrega índice de búsqueda por nombre y de
  idempotencia en `alertas`.

## 7. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Duplicar alertas al reiniciar | Consulta de existencia en BD + test que ejecuta el job dos veces |
| `pg_dump` ausente en local | Fallback EF probado en tests |
| Path traversal al descargar backups | Solo se resuelve `Path.GetFileName` dentro de `BackupsPath` |
| Archivar documentos de activos | Filtro `Activo == false` + test explícito |
| CSV con fórmulas | Escape de prefijos + test |

## 8. Lo que queda al implementador

- Generar la migración de índices con `dotnet ef` y verificar que compile.
- Mantener el estilo de DTOs/resultados existente (`OperationResult`,
  `DocumentoResult`).
- Cubrir cada tarea con tests que fallen primero (TDD) y commits chicos.
- Actualizar README y `appsettings` de ejemplo al cierre.
