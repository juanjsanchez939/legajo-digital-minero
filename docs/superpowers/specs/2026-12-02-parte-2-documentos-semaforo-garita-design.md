# Diseño — Parte 2: Gestión Documental, Semáforo y Verificación en Garita

- **Fecha:** 2026-12-02
- **Estado:** Propuesto (pendiente de aprobación)
- **Alcance:** Backend `LegajoMinero.Api` (.NET 10). El frontend PWA es Parte 4.
- **Fuente funcional:** `specs/PARTE_2_DOCUMENTOS_SEMAFORO_Y_GARITA.md` y `PLAN_MAESTRO.md`.

## 1. Intención y por qué

Hoy el sistema ya tiene el modelo de datos completo (7 entidades, cifrado AES-256,
migración y seeder) y la autenticación (registro, login con bloqueo, JWT + refresh
rotativo, recuperación). Falta el corazón funcional: que el trabajador pueda cargar
sus certificados, que el sistema calcule solo su **aptitud** (semáforo) y que la
garita pueda verificarlo con el QR o el DNI sin exponer datos sensibles ni archivos.

Esta parte convierte el legajo en una herramienta real de acreditación minera y es
prerrequisito de las Partes 3 (RRHH/alertas), 4 (PWA/offline) y 5 (panel/deploy).

## 2. Objetivos

1. Subir, reemplazar y eliminar documentos JPG/PNG/PDF ≤ 5 MB con validación de
   extensión, MIME y **magic bytes**, guardándolos fuera del root público.
2. Garantizar un único registro activo por `(id_usuario, id_tipo_documento)` y
   borrar físicamente el archivo anterior al reemplazar (cuidado de los 50 GB).
3. Calcular el **semáforo de aptitud** (VERDE/AMARILLO/ROJO) con la lógica del
   spec, evaluando "hoy" en `America/Argentina/San_Juan`.
4. Exponer el dashboard del trabajador con contadores y documentos faltantes.
5. Generar el QR propio y permitir la **verificación pública** por QR y por DNI,
   registrando auditoría y devolviendo datos enmascarados (Ley 25.326).
6. Cubrir todo con tests (unitarios del semáforo/validación + integración HTTP).

## 3. No objetivos

- No se toca el frontend PWA (Parte 4).
- No se implementan alertas automáticas ni panel RRHH (Parte 3), aunque se dejan
  los servicios preparados para reutilizarse.
- No se crean migraciones nuevas: el esquema actual ya soporta esta parte.
- No se sube foto de perfil (flujo aparte); el DTO de verificación solo devuelve
  el valor ya almacenado en `usuarios.foto_perfil_url`.

## 4. Anti-objetivos

- Que un archivo se sirva como estático público o que la verificación exponga
  `ruta_archivo`, PDFs o imágenes.
- Duplicar filas de documento al renovar o dejar archivos huérfanos en disco.
- Evaluar vencimientos con la hora del servidor en UTC en vez de la zona de San Juan.
- Confiar solo en la extensión o en el `Content-Type` del cliente.

## 5. Restricciones

- .NET 10 / EF Core 10 / PostgreSQL 16; arquitectura en capas existente
  (`Controllers → Application/Services → Infrastructure`).
- Los 10 servicios del diagrama de arquitectura de la tesis deben existir como
  clases separadas.
- Rate limiting: `/api/verificacion/*` = 30 req/min por IP; general = 120/min.
- Access token 30 min; el `idUsuario` sale del claim `ClaimTypes.NameIdentifier`.
- Tests de integración usan PostgreSQL real aislado por `ApiFactory`; hay que
  aislar también el directorio de storage por factory.

## 6. Enfoques considerados

| Enfoque | Qué implica | Trade-off | Veredicto |
|---|---|---|---|
| **A. Servicios separados (elegido)** | `AlmacenamientoService`, `DocumentoService`, `TipoDocumentoService`, `UsuarioService`, `QRService`, `VerificacionService` + un `SemaforoCalculator` compartido | Más clases y wiring, pero coincide 1:1 con la arquitectura de la tesis y separa responsabilidades (validación de archivos vs. reglas vs. verificación) | **Elegido** |
| B. Un único `DocumentosService` | Concentra subida, semáforo y verificación | Menos archivos, pero rompe el requisito de los 10 servicios y mezcla responsabilidades; difícil de testear y de extender en Parte 3 | Descartado |
| C. Semáforo dentro de `UsuarioService` | Lógica de aptitud acoplada al servicio de usuario | Duplicaría el cálculo en `DocumentoService` y `VerificacionService` o generaría dependencias cruzadas | Descartado |

**Decisión:** A, con `SemaforoCalculator` como servicio de dominio puro y
reutilizable, inyectado donde se necesite.

## 7. Arquitectura y archivos

```
backend/LegajoMinero.Api/
├─ Application/
│  ├─ DTOs/
│  │  ├─ DocumentoDtos.cs          # requests/responses de documentos y dashboard
│  │  └─ VerificacionDtos.cs       # QR y verificación pública
│  ├─ Interfaces/
│  │  ├─ IAlmacenamientoService.cs
│  │  └─ IRelojZona.cs             # opcional: permite testear "hoy"
│  └─ Services/
│     ├─ AlmacenamientoService.cs
│     ├─ DocumentoService.cs
│     ├─ TipoDocumentoService.cs
│     ├─ UsuarioService.cs
│     ├─ QRService.cs
│     └─ VerificacionService.cs
├─ Controllers/
│  ├─ TiposDocumentoController.cs
│  ├─ DocumentosController.cs
│  ├─ UsuariosController.cs
│  ├─ QrController.cs
│  └─ VerificacionController.cs
├─ Domain/
│  ├─ Enums/Enums.cs               # sin cambios
│  └─ Services/
│     ├─ SemaforoCalculator.cs
│     └─ ZonaHoraria.cs            # helper San Juan con fallback Windows
└─ Infrastructure/
   └─ Storage/
      └─ FileSignatureValidator.cs # magic bytes + MIME/extensión
```

Registro en `Program.cs`: `AddScoped` de los servicios, `AddSingleton` del
validador de firmas y del reloj/zona; política de rate limit `"verificacion"`;
`FormOptions.MultipartBodyLengthLimit = 5_500_000`.

## 8. Reglas de dominio

### 8.1. Zona horaria

`ZonaHoraria.Hoy()` usa `TimeZoneInfo` con el ID IANA
`America/Argentina/San_Juan`; si no existe en el runtime (Windows sin ICU), cae a
`Argentina Standard Time`. Siempre devuelve un `DateOnly`. Los `DateTime` de
auditoría siguen en UTC.

### 8.2. Estado de vigencia por documento

Dado `hoy` en San Juan, `diasAviso` del tipo y `fechaVencimiento`:

1. `tieneVencimiento == false` → `VIGENTE`.
2. `fechaVencimiento < hoy` → `VENCIDO`.
3. `(fechaVencimiento - hoy) <= diasAviso` → `PROXIMO`.
4. Resto → `VIGENTE`.

`diasAviso` por defecto 15 (el seeder usa 15, salvo Título Profesional = 30).

### 8.3. Semáforo general

Se evalúa en este orden y gana la primera condición:

1. `usuario.activo == false` → **ROJO** (`motivo: "TRABAJADOR INACTIVO / NO HABILITADO"`).
2. Falta algún `TipoDocumento` con `activo == true && obligatorio == true` → **ROJO**
   (`motivo: "FALTAN DOCUMENTOS OBLIGATORIOS"`).
3. Algún documento cargado (de tipo activo) está `VENCIDO` o con
   `estadoRevision == OBSERVADO` → **ROJO**.
4. Algún documento cargado (de tipo activo) está `PROXIMO` o con
   `estadoRevision == PENDIENTE` → **AMARILLO**.
5. Caso contrario → **VERDE**.

**Resolución de conflicto documentada:** `PLAN_MAESTRO` habla de "documento
obligatorio vencido" en las reglas inquebrantables, mientras que el spec de Parte 2
dice "algún documento cargado". Se adopta el criterio **más conservador** de la
Parte 2 (cualquier documento activo cargado puede poner ROJO/AMARILLO), porque en
minería un certificado opcional vencido (p. ej. Certificado de Altura) también
afecta la aptitud. Los tipos inactivos no inciden en el semáforo. Queda anotado como
decisión revisable por RRHH.

Los contadores del dashboard se calculan sobre documentos de tipos activos:
`vigentes`, `proximos`, `vencidos`, `pendientes`, `observados` y `faltantes`
(obligatorios activos sin documento).

### 8.4. Almacenamiento y validación

- Raíz configurable `Storage:DocumentsPath` (dev `./storage/documentos`).
- Permitidos: `.jpg/.jpeg`→`image/jpeg`, `.png`→`image/png`, `.pdf`→`application/pdf`.
- Se valida: archivo no vacío, tamaño ≤ 5 MB, extensión↔MIME declarado y **magic
  bytes**: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, PDF `%PDF` (`25 50 44 46`).
- Nombre único `{idUsuario}_{idTipoDocumento}_{Guid:N}{ext}`; `ruta_archivo` guarda
  el **nombre relativo** a la raíz (portable dev/prod). Al leer/borrar se resuelve
  contra la raíz.
- Nunca se sirve como estático; solo por `GET /api/documentos/{id}/archivo`.
- Si falla el guardado en BD tras escribir el archivo, se borra el archivo
  (acción compensatoria).

### 8.5. Alta / reemplazo / baja

- **Alta**: el tipo debe existir, estar activo y no tener ya un documento del
  trabajador para ese tipo (si existe, responde 409 y sugiere `PUT`).
- **Reemplazo** (`PUT`): reutiliza la misma fila, borra el archivo anterior, escribe
  el nuevo y actualiza `fechaVencimiento`/`descripcion`. Si sube el trabajador,
  `estadoRevision = PENDIENTE` y `observacionRrhh = null`; si sube un
  `ADMINISTRADOR`, `estadoRevision = VALIDADO`. Elimina las alertas previas del
  documento para reiniciar el ciclo.
- **Baja** (`DELETE`): solo el dueño y solo si el tipo **no** es obligatorio. Borra
  archivo y fila.

## 9. Contratos HTTP

Todos los endpoints autenticados responden 401 sin token y 403 si el recurso no es
propio (salvo `ADMINISTRADOR`). Errores con `ProblemDetails` (título + detalle en
español), igual que `AuthController`.

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/api/tipos-documento` | JWT | Tipos activos: `{idTipoDocumento, nombre, descripcion, obligatorio, diasAviso}` |
| POST | `/api/documentos/cargar` | JWT | Multipart: `idTipoDocumento`, `tieneVencimiento`, `fechaVencimiento?`, `descripcion?`, `archivo`. `[RequestSizeLimit(5_500_000)]` |
| PUT | `/api/documentos/{id}` | JWT dueño | Multipart: archivo y/o `fechaVencimiento`/`descripcion` |
| DELETE | `/api/documentos/{id}` | JWT dueño | Solo si el tipo no es obligatorio |
| GET | `/api/documentos/{id}/archivo` | JWT dueño/ADMIN | Stream con `Content-Type` y nombre original |
| GET | `/api/usuarios/mi-dashboard` | JWT | Semáforo + contadores + documentos + faltantes + `fechaSincronizacionUtc` |
| GET | `/api/qr/mi-codigo` | JWT | `{qrToken, urlVerificacion}` con `Frontend:BaseUrl` |
| GET | `/api/verificacion/qr/{qrToken:guid}` | Público | Rate limit `verificacion`; audita `metodo=QR` |
| GET | `/api/verificacion/dni/{dni}` | Público | Rate limit `verificacion`; audita `metodo=DNI` |

### 9.1. DTO de verificación (enmascarado)

```json
{
  "nombreCompleto": "Juan Pérez",
  "dniEnmascarado": "**.***.456",
  "especialidad": "Operador",
  "fotoPerfilUrl": null,
  "activo": true,
  "semaforoGeneral": "AMARILLO",
  "motivo": null,
  "fechaHoraConsultaUtc": "2026-12-02T12:00:00Z",
  "documentos": [
    { "tipoNombre": "Examen Médico", "estadoVigencia": "PROXIMO", "estadoRevision": "VALIDADO", "fechaVencimiento": "2026-12-10" }
  ]
}
```

Jamás incluye `rutaArchivo`, links de descarga ni el DNI completo. Si no se
encuentra el QR/DNI → 404 sin auditar. Cada consulta válida inserta una fila en
`verificaciones` (`metodo`, `ipVerificador`, `estadoVerificado`, `fechaVerificacion`).

## 10. Manejo de errores y validación

- DTOs con DataAnnotations para campos de formulario simples; el archivo se valida
  en `AlmacenamientoService` (tamaño, extensión, MIME, magic bytes).
- `fechaVencimiento` es obligatoria y `>= hoy` cuando `tieneVencimiento == true`.
- Se devuelven mensajes en español y códigos: 400 validación, 401 sin sesión,
  403 ajeno/inactivo, 404 inexistente, 409 duplicado, 413/400 archivo inválido.

## 11. Pruebas (TDD)

Se escribe primero el test que falla, luego la implementación.

1. **Unitarios**
   - `SemaforoCalculator`: inactivo→ROJO; falta obligatorio→ROJO; vencido→ROJO;
     observado→ROJO; próximo→AMARILLO; pendiente→AMARILLO; todo vigente/validado→VERDE;
     sin vencimiento→VIGENTE; borde día `diasAviso` y `hoy`.
   - `ZonaHoraria.Hoy()` con fallback.
   - `FileSignatureValidator`: acepta firmas válidas y rechaza ejecutable renombrado,
     extensión/MIME incoherentes y > 5 MB.
2. **Integración (ApiFactory + PostgreSQL aislado)**
   - Carga válida, rechazo por tamaño/tipo/firma.
   - Reemplazo borra el archivo anterior del disco y no duplica fila.
   - Borrado bloqueado para tipo obligatorio; permitido para opcional.
   - Dashboard refleja estados y faltantes; usuario inactivo→ROJO.
   - Verificación QR/DNI devuelve DTO enmascarado, audita y no expone archivos.
   - 404 para token/DNI inexistente; 401 para endpoints protegidos.
   - Aislamiento de storage: `ApiFactory` crea un directorio temporal y lo borra en
     `Dispose`.

## 12. Entrega en 3 cortes

Cada corte deja `dotnet test` en verde y se commitea por separado.

1. **Corte 1 — Documentos:** validación/almacenamiento, `DocumentoService`,
   `TipoDocumentoService`, endpoints de tipos y documentos (cargar/put/delete/archivo).
2. **Corte 2 — Semáforo:** `SemaforoCalculator`, `UsuarioService` y
   `GET /api/usuarios/mi-dashboard`.
3. **Corte 3 — Garita:** `QRService`, `VerificacionService`, endpoints públicos,
   rate limit `verificacion` y auditoría.

**Definition of Done (Parte 2):** subida rechaza > 5 MB y formatos inválidos;
renovar borra el archivo viejo sin duplicar fila; el semáforo cubre ROJO por falta/
vencido/observado/inactivo; QR y DNI auditan y nunca exponen archivos; tests verdes.

## 13. Decisiones delegadas al builder

- Nombre exacto de DTOs y helpers internos.
- Estrategia de lectura de archivos (stream vs. `FileStreamResult`).
- Contenido de logs (sin datos sensibles).
- Cómo se representa `motivo` en el dashboard (string nullable).
- Detalle de mensajes de error, manteniendo tono y español del proyecto.
