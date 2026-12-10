# Checklist de pruebas (sin Excel real todavía)

Usar junto con `docs/samples/ejemplo-beneficiarios.xlsx` o con el seed de datos ficticios.

## Preparación
- [ ] `docker compose up --build` levanta db + backend + frontend.
- [ ] Backend responde en `http://localhost:3000/api` (al menos login) y frontend en `http://localhost:5173`.
- [ ] Seed admin creado (ver `.env`). Al ingresar con admin, obliga cambio de contraseña.

## Usuarios / roles
- [ ] Registro de asesora (nombre, documento, usuario, contraseña, confirmación) crea cuenta activa con rol ASESORA.
- [ ] No existe forma de auto-asignar rol admin desde el registro.
- [ ] Login con credenciales incorrectas muestra error.
- [ ] Cuenta suspendida no puede ingresar.
- [ ] Admin puede: listar, suspender, activar, restablecer contraseña.
- [ ] Al restablecer contraseña, se marca temporal y al ingresar obliga cambio.

## Importación (admin)
- [ ] Carga `docs/samples/ejemplo-beneficiarios.xlsx`.
- [ ] Muestra resumen: filas leídas, procesadas, creadas, actualizadas, con error.
- [ ] Se muestra fecha de última importación.
- [ ] Reimportar el mismo archivo: actualiza (no duplica beneficiarios) y no borra pagos.
- [ ] Un archivo con filas vacías/duplicadas/incompletas reporta errores sin caerse.

## Consulta / validación
- [ ] Buscar documento existente muestra beneficiario, apoderado (si hay), estado.
- [ ] Buscar documento inexistente muestra “No encontrado”.
- [ ] Caso habilitado + reclama beneficiario con documento correcto => “Habilitado para reclamar”.
- [ ] Documento reclamante distinto al beneficiario => “No habilitado” (motivo claro).
- [ ] Reclama apoderado asociado y vigente => “Habilitado para reclamar”.
- [ ] Reclama apoderado asociado pero NO vigente => “No habilitado”.
- [ ] Documento no corresponde a apoderado del beneficiario => “No habilitado”.
- [ ] Estado sin definir (requiere revisión) => no permite registrar.
- [ ] Se muestra aviso de verificación física del documento.

## Registro de pagos
- [ ] Con validación satisfactoria se habilita “Registrar pago”.
- [ ] Pide periodo/ciclo y fecha; confirma antes de guardar.
- [ ] Guarda y muestra confirmación; queda listado en Pagos registrados.
- [ ] No permite registrar si la validación no es satisfactoria.
- [ ] No permite duplicar el mismo beneficiario+periodo (muestra error).
- [ ] El pago queda asociado a la asesora que lo registró.
- [ ] No hay opción de eliminar pagos.

## Reportes (solo administrador)
- [ ] La asesora no ve la opción “Reportes” en el menú y, si escribe la URL, se le redirige al inicio.
- [ ] El administrador sí ve y accede a Reportes.
- [ ] Muestra totales, por periodo, por asesora.
- [ ] Filtro por periodo funciona.
- [ ] Exporta a Excel.

## Pendiente (cuando llegue el Excel real)
- [ ] Confirmar mapeo de columnas (documento/nombre/estado beneficiario; documento/nombre/vigencia apoderado).
- [ ] Confirmar regla de reimportación y tratamiento de duplicados.
- [ ] Confirmar si el duplicado de pago es por periodo o por periodo+concepto.
- [ ] Ajustar validación de “habilitado” según valores reales del Excel.
