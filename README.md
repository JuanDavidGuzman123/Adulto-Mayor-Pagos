# Pago Adulto Mayor (consulta, validación y registro de pagos)

Aplicativo web sencillo para consultar beneficiarios del programa Adulto Mayor, validar quién reclama (beneficiario o apoderado) y registrar el pago cuando la validación sea satisfactoria.

## Stack
- Frontend: React + TypeScript + Vite + Tailwind CSS
- Backend: NestJS + TypeScript
- Base de datos: PostgreSQL
- ORM: Prisma
- Lectura de Excel: ExcelJS
- Despliegue: Docker / docker-compose

## Estructura
- `backend/` API NestJS + Prisma
- `frontend/` SPA React
- `docker-compose.yml` orquestación (db, backend, frontend/nginx)

## Requisitos
- Docker y Docker Compose (recomendado para ejecutar todo)
- Node.js 20+ (solo si se ejecuta en modo desarrollo local)

## Configuración
1. Copiar variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Ajustar valores (especialmente `JWT_SECRET` y credenciales del admin inicial).

### Usuario administrador inicial (seed)
El backend crea un administrador inicial si no existe (usa `ADMIN_*` del `.env`).
- Por seguridad queda marcado con `mustChangePassword=true` (debe cambiar la contraseña al ingresar).

## Ejecución con Docker
Requisito: Docker (Docker Desktop en Windows/Mac, Docker Engine + compose en Linux).

```bash
docker compose up --build
```
Servicios:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3000/api
- PostgreSQL: localhost:5432

El contenedor del backend ejecuta `prisma migrate deploy` y el seed del administrador inicial al iniciar.

### Abrir desde otro computador (misma red)
1. En el computador servidor, ejecutar `docker compose up -d --build`.
2. Averiguar la IP local del servidor (ej. `192.168.1.50`).
3. Desde el otro computador abrir: `http://192.168.1.50:5173`.
4. Permitir los puertos 5173 (y 3000 si se requiere) en el firewall del servidor.

Importante: la app debe quedar corriendo en el computador servidor; el repositorio de GitHub es el código, no un sitio ya publicado.

## Ejecución en desarrollo (local)
Base de datos (ejemplo con Docker solo para DB):
```bash
docker compose up -d db
```

Backend:
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run start:dev
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

## Interfaz
- Diseño empresarial en azul oscuro, blanco y verde, con tipografía Inter.
- Menú lateral fijo en escritorio y menú deslizante en tabletas/móviles.
- Pantalla de inicio centrada en la búsqueda por documento.
- Formularios cortos, botones grandes, estados vacíos y confirmaciones con modal.
- Capturas de referencia en `docs/capturas/` (vistas de administrador y asesora).

## Funcionalidad implementada (núcleo)
- Login y registro autónomo de asesoras (sin correo/código/aprobación). Rol fijo `ASESORA`.
- Admin: listar/activar/suspender cuentas y restablecer contraseña temporal (obliga cambio).
- Consulta por documento del beneficiario: muestra beneficiario, apoderado(s), estado/habilitación y pagos recientes.
- Validación de reclamante:
  - Beneficiario: documento debe coincidir y estar habilitado.
  - Apoderado: documento debe coincidir con apoderado asociado; si existe dato de autorización, debe estar vigente.
- Registro de pago (solo si la validación es satisfactoria): periodo/ciclo, fecha, tipo de reclamante, asesora (sesión).
- Anti-duplicado: restricción única en BD (`beneficiaryId + paymentPeriod`) + validación en servicio/transacción.
- Importación de Excel (admin): lee .xlsx, valida filas, upsert por documento de beneficiario, resumen y errores. **No elimina pagos**.
- Reportes básicos: totales, por periodo, por asesora; exportación a Excel. **Módulo y exportación disponibles solo para administración** (las asesoras no ven ni acceden a Reportes).

## Decisiones pendientes / supuestos (IMPORTANTE)
Estas decisiones deben confirmarse con el archivo Excel real y el equipo operativo:

1. **Estructura del Excel (BLOQUEANTE para mapeo definitivo):** no se asumen nombres de columnas. El importador detecta alias comunes (documento/nombre/estado/apoderado). Con el Excel real se debe ajustar el mapeo exacto.
2. **Regla de re-importación (por defecto, segura):**
   - UPSERT por documento del beneficiario (actualiza datos, no borra pagos).
   - Apoderados se upsert por (beneficiario, documento).
   - Filas sin documento/nombre no se guardan y se reportan.
   - Duplicados dentro del mismo archivo: se procesa la primera aparición y se reportan las siguientes.
   - Nunca se eliminan pagos ni históricos de importación.
3. **Periodo vs concepto:** el modelo evita duplicado por `(beneficiario, periodo)`. Si el negocio maneja “concepto” separado, debe agregarse al formulario y a la restricción única.
4. **Habilitación:** depende de la columna real del Excel. Si no hay dato claro, el sistema marca “Requiere revisión” y no permite registrar.
5. **Autorización vigente del apoderado:** si el Excel no trae vigencia, se valida asociación+documento y se indica que debe verificarse físicamente.
6. **Métrica “beneficiarios consultados” / “pagos pendientes”:** no se calculan sin una definición de fuente; se dejan como nota en reportes.
7. **Despliegue/HTTPS:** compose está listo para LAN; para producción pública agregar reverse proxy/certificado HTTPS.

## Seguridad (base)
- Contraseñas con hash (bcrypt).
- Roles `ADMIN` / `ASESORA` enforced en backend (guards).
- Validación de DTOs en backend (`ValidationPipe`).
- Restricción única anti-duplicado de pagos en PostgreSQL.
- Rutas protegidas por JWT.

## Notas de alcance
Se mantuvo intencionalmente simple: sin aprobaciones, notificaciones avanzadas, auditoría extensa, flujos complejos ni estadísticas innecesarias.
