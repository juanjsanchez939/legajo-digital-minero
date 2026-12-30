# Capturas reales del sistema (para la tesis)

Tomadas el 30/12/2026 con Playwright contra la app local (backend .NET 10 +
PostgreSQL + frontend Vite), con datos de demostración: 4 trabajadores (verde,
amarillo, rojo y baja), documentos, alertas, una observación de RRHH y un
respaldo manual.

| Archivo | Pantalla | Descripción |
|---|---|---|
| `01-login-trabajador.png` | `/login` (móvil) | Acceso del empleado |
| `02-dashboard-trabajador.png` | `/dashboard` | Semáforo ATENCIÓN, contadores, próximos a vencer (incluye uno pendiente de revisión) y resumen documental |
| `03-documentos-trabajador.png` | `/documentos` | Lista de documentos con filtros de vigencia y badges |
| `04-alertas-trabajador.png` | `/alertas` | Bandeja con 2 alertas sin leer y badge |
| `05-qr-trabajador.png` | `/qr` | Código QR dinámico, reloj en vivo y DNI |
| `06-perfil-trabajador.png` | `/perfil` | Datos personales, foto y cambio de contraseña |
| `07-garita-dni.png` | `/garita` | Búsqueda de contingencia por DNI (Juan Pérez → ATENCIÓN) |
| `08-credencial-verificacion.png` | `/verificacion/:qrToken` | Credencial pública: semáforo, DNI enmascarado y tabla documental |
| `09-login-rrhh.png` | `/admin/login` | Acceso corporativo de RRHH |
| `10-panel-rrhh-padron.png` | `/admin` | Padrón: índice de aptitud, KPIs, filtros y tabla de trabajadores |
| `11-legajo-detalle.png` | `/admin/trabajadores/3` | Legajo 360 de Juan Pérez: documentos, validar/observar, notificar e historial |
| `12-tipos-documento.png` | `/admin/tipos` | Catálogo de tipos de documento |
| `13-backups.png` | `/admin/backups` | Backups con un respaldo manual exitoso |
