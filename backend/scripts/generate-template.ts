import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Genera:
 * - docs/samples/plantilla-beneficiarios.xlsx (encabezados recomendados)
 * - docs/samples/ejemplo-beneficiarios.xlsx (datos ficticios para pruebas)
 *
 * NOTA: Esta plantilla es de referencia. La estructura real se confirmará con el Excel oficial.
 */
async function main() {
  const outDir = path.resolve(__dirname, '../../docs/samples');
  fs.mkdirSync(outDir, { recursive: true });

  // Plantilla vacía
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Beneficiarios');
  ws.columns = [
    { header: 'documento_beneficiario', key: 'documento_beneficiario', width: 22 },
    { header: 'nombre_beneficiario', key: 'nombre_beneficiario', width: 36 },
    { header: 'estado', key: 'estado', width: 16 },
    { header: 'documento_apoderado', key: 'documento_apoderado', width: 22 },
    { header: 'nombre_apoderado', key: 'nombre_apoderado', width: 36 },
    { header: 'autorizacion_vigente', key: 'autorizacion_vigente', width: 20 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.addRow({
    documento_beneficiario: '123456789',
    nombre_beneficiario: 'NOMBRE COMPLETO BENEFICIARIO',
    estado: 'HABILITADO',
    documento_apoderado: '987654321',
    nombre_apoderado: 'NOMBRE COMPLETO APODERADO',
    autorizacion_vigente: 'SI',
  });

  const inst = wb.addWorksheet('Instrucciones');
  inst.getColumn(1).width = 120;
  const lines = [
    'PLANTILLA DE REFERENCIA - PAGO ADULTO MAYOR',
    '',
    'Esta plantilla NO es la estructura oficial definitiva. Sirve para probar el importador mientras llega el Excel real.',
    '',
    'Columnas recomendadas (el importador también reconoce alias comunes):',
    '- documento_beneficiario (OBLIGATORIO): número de documento del beneficiario.',
    '- nombre_beneficiario (OBLIGATORIO): nombre completo del beneficiario.',
    '- estado (opcional pero recomendado): habilitación. Valores sugeridos: HABILITADO / NO HABILITADO. Si queda vacío se marca "Requiere revisión".',
    '- documento_apoderado (opcional): documento del apoderado, si existe.',
    '- nombre_apoderado (opcional): nombre del apoderado.',
    '- autorizacion_vigente (opcional): SI / NO. Si se omite, el sistema valida por asociación y documento y se debe verificar físicamente.',
    '',
    'Notas:',
    '- No incluir filas vacías.',
    '- Un beneficiario por fila. Si un beneficiario tiene apoderado, se coloca en la misma fila.',
    '- La importación NO elimina pagos registrados previamente.',
    '- Antes de la carga real, confirmar el mapeo con el Excel oficial.',
  ];
  lines.forEach((t, i) => { inst.getCell(i + 1, 1).value = t; if (i === 0) inst.getCell(1, 1).font = { bold: true, size: 13 }; });

  await wb.xlsx.writeFile(path.join(outDir, 'plantilla-beneficiarios.xlsx'));

  // Ejemplo con datos ficticios
  const wb2 = new ExcelJS.Workbook();
  const ws2 = wb2.addWorksheet('Beneficiarios');
  ws2.columns = ws.columns;
  ws2.getRow(1).font = { bold: true };
  ws2.views = [{ state: 'frozen', ySplit: 1 }];
  const samples = [
    { documento_beneficiario: '1001001001', nombre_beneficiario: 'ANA MARIA PEREZ GOMEZ', estado: 'HABILITADO', documento_apoderado: '2002002001', nombre_apoderado: 'CARLOS PEREZ GOMEZ', autorizacion_vigente: 'SI' },
    { documento_beneficiario: '1001001002', nombre_beneficiario: 'JOSE LUIS RODRIGUEZ DIAZ', estado: 'HABILITADO', documento_apoderado: '2002002002', nombre_apoderado: 'MARTHA DIAZ RUIZ', autorizacion_vigente: 'NO' },
    { documento_beneficiario: '1001001003', nombre_beneficiario: 'ROSA ELENA MARTINEZ LOPEZ', estado: 'NO HABILITADO', documento_apoderado: '', nombre_apoderado: '', autorizacion_vigente: '' },
    { documento_beneficiario: '1001001004', nombre_beneficiario: 'MANUEL ANTONIO GARCIA TORRES', estado: '', documento_apoderado: '2002002004', nombre_apoderado: 'LUISA GARCIA TORRES', autorizacion_vigente: '' },
    { documento_beneficiario: '1001001005', nombre_beneficiario: 'CARMEN ROSA SANCHEZ MORA', estado: 'HABILITADO', documento_apoderado: '', nombre_apoderado: '', autorizacion_vigente: '' },
  ];
  samples.forEach((s) => ws2.addRow(s));
  await wb2.xlsx.writeFile(path.join(outDir, 'ejemplo-beneficiarios.xlsx'));

  console.log('Generado:');
  console.log(' - ' + path.join(outDir, 'plantilla-beneficiarios.xlsx'));
  console.log(' - ' + path.join(outDir, 'ejemplo-beneficiarios.xlsx'));
}

main().catch((e) => { console.error(e); process.exit(1); });
