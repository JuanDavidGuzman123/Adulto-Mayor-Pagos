import { BadRequestException, Injectable } from '@nestjs/common';
import { ImportStatus, Prisma } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Mapeo de columnas del Excel (beneficiario/apoderado).
 * - Soporta encabezado simple (1 fila) con alias.
 * - Soporta formato real con 2 filas de encabezado:
 *   fila de grupo ("DATOS DEL BENEFICIARIO" / "DATOS DEL APODERADO")
 *   + fila de detalle (nombres/apellidos/tipo doc/número de cédula).
 * El Excel puede cambiar; el mapeo se basa en alias/contiene, no en posiciones fijas.
 * Además de los campos canónicos, se guardan TODOS los campos del grupo en `extra`.
 */
const COLUMN_ALIASES = {
  beneficiaryDocument: ['documento_beneficiario', 'documento beneficiario', 'cedula_beneficiario', 'cedula beneficiario', 'documento', 'cedula', 'nro_documento', 'numero_documento'],
  beneficiaryName: ['nombre_beneficiario', 'nombre beneficiario', 'nombres_beneficiario', 'beneficiario', 'nombre_completo', 'nombre completo', 'nombres y apellidos', 'nombre'],
  beneficiaryStatus: ['estado', 'habilitado', 'estado_beneficiario', 'habilitacion', 'novedad'],
  proxyDocument: ['documento_apoderado', 'documento apoderado', 'cedula_apoderado', 'cedula apoderado', 'doc_apoderado'],
  proxyName: ['nombre_apoderado', 'nombre apoderado', 'apoderado', 'nombres_apoderado'],
  proxyAuthorized: ['autorizacion_vigente', 'apoderado_vigente', 'vigente', 'autorizado'],
};

function normalizeHeader(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object' && 'text' in (v as any)) return String((v as any).text).trim();
  if (typeof v === 'object' && 'richText' in (v as any)) return ((v as any).richText || []).map((r: any) => r.text).join('').trim();
  return String(v).trim();
}

function parseBool(v: string): boolean | null {
  const n = normalizeHeader(v);
  if (!n) return null;
  if (['si', 's', '1', 'true', 'activo', 'habilitado', 'vigente', 'x'].includes(n)) return true;
  if (['no', 'n', '0', 'false', 'inactivo', 'no_habilitado', 'no_vigente'].includes(n)) return false;
  return null;
}

function parseEnabled(statusRaw: string): boolean | null {
  const n = normalizeHeader(statusRaw);
  if (!n) return null;
  const yes = ['si', 'habilitado', 'activo', 'apto', 'elegible', '1', 'true', 'x'];
  const no = ['no', 'inhabilitado', 'inactivo', 'no_apto', 'no_elegible', '0', 'false', 'fallecido', 'retirado'];
  if (yes.includes(n)) return true;
  if (no.includes(n)) return false;
  return null;
}

function includesAny(haystack: string, needles: string[]) {
  return needles.some((n) => haystack.includes(n));
}

function isDocField(norm: string) {
  return (
    includesAny(norm, ['numero_de_cedula', 'numero_documento', 'nro_documento', 'num_documento']) ||
    norm === 'cedula' ||
    norm === 'documento'
  );
}

function isNamePartField(norm: string) {
  return (
    norm.startsWith('primer_nombre') ||
    norm.startsWith('segundo_nombre') ||
    norm.startsWith('primer_apellido') ||
    norm.startsWith('segundo_apellido')
  );
}

function isFullNameField(norm: string) {
  return includesAny(norm, ['nombre_completo', 'nombres_y_apellidos', 'nombre_beneficiario', 'nombre_apoderado', 'beneficiario', 'apoderado']) || norm === 'nombre';
}

type ColInfo = { col: number; field: string; group: 'beneficiario' | 'apoderado' | 'general' };
type ColMap = {
  headerRowIndex: number;
  dataStartRow: number;
  benDoc?: number;
  benName?: number;
  benNameParts?: number[];
  benStatus?: number;
  proxyDoc?: number;
  proxyName?: number;
  proxyNameParts?: number[];
  proxyAuth?: number;
  detectedHeaders: string[];
  allCols: ColInfo[]; // para guardar TODOS los datos en extra
};

function detectColumns(sheet: ExcelJS.Worksheet): ColMap {
  const maxScan = Math.min(10, sheet.rowCount);
  let detailRowIndex = 1;
  let groupRowIndex = 0;

  for (let r = 1; r <= maxScan; r++) {
    const row = sheet.getRow(r);
    let hasDoc = false;
    let hasName = false;
    row.eachCell({ includeEmpty: false }, (cell) => {
      const n = normalizeHeader(cellText(cell.value));
      if (!n) return;
      if (isDocField(n)) hasDoc = true;
      if (isNamePartField(n) || isFullNameField(n)) hasName = true;
    });
    if (hasDoc && hasName) {
      detailRowIndex = r;
      if (r > 1) {
        const prev = sheet.getRow(r - 1);
        let hasGroup = false;
        prev.eachCell({ includeEmpty: false }, (cell) => {
          const n = normalizeHeader(cellText(cell.value));
          if (n.includes('beneficiario') || n.includes('apoderado')) hasGroup = true;
        });
        if (hasGroup) groupRowIndex = r - 1;
      }
      break;
    }
  }

  const detail = sheet.getRow(detailRowIndex);
  const group = groupRowIndex ? sheet.getRow(groupRowIndex) : null;
  const detectedHeaders: string[] = [];
  const benNameParts: number[] = [];
  const proxyNameParts: number[] = [];
  const allCols: ColInfo[] = [];
  const map: ColMap = { headerRowIndex: detailRowIndex, dataStartRow: detailRowIndex + 1, benNameParts, proxyNameParts, detectedHeaders, allCols };

  detail.eachCell({ includeEmpty: false }, (cell, col) => {
    const field = normalizeHeader(cellText(cell.value));
    if (!field) return;
    const grp = group ? normalizeHeader(cellText(group.getCell(col).value)) : '';
    detectedHeaders.push(grp ? `${grp}:${field}` : field);

    const isBen = grp.includes('beneficiario');
    const isProxy = grp.includes('apoderado');
    const groupTag: 'beneficiario' | 'apoderado' | 'general' = isBen ? 'beneficiario' : isProxy ? 'apoderado' : 'general';
    allCols.push({ col, field, group: groupTag });

    if (isDocField(field)) {
      if (isBen && !map.benDoc) { map.benDoc = col; return; }
      if (isProxy && !map.proxyDoc) { map.proxyDoc = col; return; }
      if (!grp) {
        if (!map.benDoc) { map.benDoc = col; return; }
        if (!map.proxyDoc) { map.proxyDoc = col; return; }
      }
    }

    if (isNamePartField(field)) {
      if (isBen) { benNameParts.push(col); return; }
      if (isProxy) { proxyNameParts.push(col); return; }
    }

    if (isFullNameField(field)) {
      if (isBen && !map.benName) { map.benName = col; return; }
      if (isProxy && !map.proxyName) { map.proxyName = col; return; }
      if (!grp) {
        if (includesAny(field, ['apoderado']) && !map.proxyName) { map.proxyName = col; return; }
        if (!map.benName) { map.benName = col; return; }
      }
    }

    if (!map.benStatus && COLUMN_ALIASES.beneficiaryStatus.map(normalizeHeader).includes(field)) { map.benStatus = col; return; }
    if (!map.proxyAuth && COLUMN_ALIASES.proxyAuthorized.map(normalizeHeader).includes(field)) { map.proxyAuth = col; return; }
  });

  // Fallback formato simple (1 fila, sin grupos)
  if (!map.benDoc || (!map.benName && benNameParts.length === 0)) {
    const headers: Record<string, number> = {};
    detail.eachCell((cell, col) => { const k = normalizeHeader(cellText(cell.value)); if (k) headers[k] = col; });
    const findCol = (aliases: string[]) => { for (const a of aliases) { const k = normalizeHeader(a); if (headers[k]) return headers[k]; } return undefined; };
    map.benDoc = map.benDoc ?? findCol(COLUMN_ALIASES.beneficiaryDocument);
    map.benName = map.benName ?? findCol(COLUMN_ALIASES.beneficiaryName);
    map.benStatus = map.benStatus ?? findCol(COLUMN_ALIASES.beneficiaryStatus);
    map.proxyDoc = map.proxyDoc ?? findCol(COLUMN_ALIASES.proxyDocument);
    map.proxyName = map.proxyName ?? findCol(COLUMN_ALIASES.proxyName);
    map.proxyAuth = map.proxyAuth ?? findCol(COLUMN_ALIASES.proxyAuthorized);
  }

  // Heurística sin grupos: partir nombre parts por posición respecto al 2do doc.
  if (!groupRowIndex && map.benDoc && map.proxyDoc && benNameParts.length === 0 && proxyNameParts.length === 0) {
    const allNameParts: number[] = [];
    detail.eachCell({ includeEmpty: false }, (cell, col) => { if (isNamePartField(normalizeHeader(cellText(cell.value)))) allNameParts.push(col); });
    for (const c of allNameParts) {
      if (c < map.proxyDoc!) benNameParts.push(c);
      else proxyNameParts.push(c);
    }
  }

  // Si hay grupos, asegurar que allCols refleje la clasificación (ya lo hace).
  // Si no hay grupos, marcar todo como 'general' excepto lo que podamos inferir (se guarda en beneficiary.extra).
  if (!groupRowIndex) {
    for (const c of allCols) {
      if (c.col === map.proxyDoc || c.col === map.proxyName || (map.proxyNameParts || []).includes(c.col)) c.group = 'apoderado';
      else c.group = 'beneficiario'; // contexto general + campos beneficiario -> se guarda en beneficiario.extra
    }
  }

  return map;
}

function composeName(row: ExcelJS.Row, parts: number[] | undefined, singleCol?: number): string {
  if (parts && parts.length > 0) {
    const pieces = parts
      .map((c) => cellText(row.getCell(c).value))
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    return pieces.join(' ').trim();
  }
  if (singleCol) return cellText(row.getCell(singleCol).value).replace(/\s+/g, ' ').trim();
  return '';
}

function buildExtra(row: ExcelJS.Row, cols: ColInfo[], group: 'beneficiario' | 'apoderado'): Prisma.InputJsonValue | undefined {
  const obj: Record<string, string | number | null> = {};
  for (const c of cols) {
    if (c.group !== group) continue;
    const raw = row.getCell(c.col).value;
    const txt = cellText(raw);
    if (txt === '') continue;
    // Preservar números (cédula/códigos) como número cuando aplique, si no como texto.
    if (typeof raw === 'number' && Number.isFinite(raw)) obj[c.field] = raw;
    else obj[c.field] = txt;
  }
  return Object.keys(obj).length > 0 ? (obj as Prisma.InputJsonValue) : undefined;
}

@Injectable()
export class ImportsService {
  constructor(private prisma: PrismaService) {}

  async last() {
    return this.prisma.importRun.findFirst({ orderBy: { createdAt: 'desc' } });
  }

  async list() {
    return this.prisma.importRun.findMany({ orderBy: { createdAt: 'desc' }, take: 20 });
  }

  /**
   * Importa beneficiarios/apoderados desde Excel.
   * Regla (segura):
   * - UPSERT por documento del beneficiario (actualiza datos; no borra pagos).
   * - Apoderados: upsert por (beneficiaryId, documento). No borra pagos.
   * - Filas sin documento/nombre de beneficiario se reportan y no se guardan.
   * - Duplicados dentro del archivo: se procesa la primera aparición y se reportan las siguientes.
   * - Nunca se eliminan pagos ni importaciones previas.
   * - Guarda TODOS los campos del grupo beneficiario/apoderado en `extra` (JSON).
   */
  async importBeneficiaries(file: Express.Multer.File, userId: string) {
    if (!file) throw new BadRequestException('Debe adjuntar un archivo Excel');
    const name = (file.originalname || '').toLowerCase();
    if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
      throw new BadRequestException('El archivo debe ser de tipo Excel (.xlsx)');
    }

    const run = await this.prisma.importRun.create({
      data: { fileName: file.originalname, status: ImportStatus.PROCESSING, createdById: userId },
    });

    // Cada importación de Excel inicia un nuevo periodo automáticamente.
    // El periodo anterior se cierra y este queda como activo.
    await this.prisma.$transaction([
      this.prisma.paymentPeriod.updateMany({
        where: { isActive: true },
        data: { isActive: false, endedAt: new Date() },
      }),
      this.prisma.paymentPeriod.create({
        data: {
          name: file.originalname || 'Periodo importado',
          isActive: true,
          startedAt: new Date(),
          importRunId: run.id,
        },
      }),
    ]);

    const errors: Array<{ row: number; message: string }> = [];
    let totalRows = 0;
    let processedRows = 0;
    let createdRows = 0;
    let updatedRows = 0;

    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(file.buffer as any);
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new BadRequestException('El archivo no contiene hojas');

      const cols = detectColumns(sheet);
      if (!cols.benDoc || (!cols.benName && (!cols.benNameParts || cols.benNameParts.length === 0))) {
        throw new BadRequestException(
          'No se encontraron las columnas obligatorias de beneficiario (documento y nombre). ' +
            'Encabezados detectados: ' + (cols.detectedHeaders.join(', ') || '(ninguno)'),
        );
      }

      const seenDocs = new Set<string>();
      const rows: Array<{
        rowNumber: number;
        benDoc: string;
        benName: string;
        statusRaw: string;
        proxyDoc: string;
        proxyName: string;
        proxyAuthRaw: string;
        benExtra?: Prisma.InputJsonValue;
        proxyExtra?: Prisma.InputJsonValue;
      }> = [];

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber < cols.dataStartRow) return;
        const benDoc = cellText(row.getCell(cols.benDoc!).value);
        const benName = composeName(row, cols.benNameParts, cols.benName);
        const statusRaw = cols.benStatus ? cellText(row.getCell(cols.benStatus).value) : '';
        const proxyDoc = cols.proxyDoc ? cellText(row.getCell(cols.proxyDoc).value) : '';
        const proxyName = composeName(row, cols.proxyNameParts, cols.proxyName);
        const proxyAuthRaw = cols.proxyAuth ? cellText(row.getCell(cols.proxyAuth).value) : '';
        if (!benDoc && !benName && !proxyDoc && !proxyName) return;
        const benExtra = buildExtra(row, cols.allCols, 'beneficiario');
        const proxyExtra = buildExtra(row, cols.allCols, 'apoderado');
        rows.push({ rowNumber, benDoc, benName, statusRaw, proxyDoc, proxyName, proxyAuthRaw, benExtra, proxyExtra });
      });

      totalRows = rows.length;
      const BATCH = 200;
      for (let i = 0; i < rows.length; i += BATCH) {
        const batch = rows.slice(i, i + BATCH);
        for (const r of batch) {
          if (!r.benDoc) { errors.push({ row: r.rowNumber, message: 'Documento de beneficiario vacío' }); continue; }
          if (!r.benName) { errors.push({ row: r.rowNumber, message: 'Nombre de beneficiario vacío' }); continue; }
          if (seenDocs.has(r.benDoc)) { errors.push({ row: r.rowNumber, message: `Documento duplicado en el archivo: ${r.benDoc}` }); continue; }
          seenDocs.add(r.benDoc);

          const enabled = parseEnabled(r.statusRaw);
          try {
            const result = await this.prisma.$transaction(async (tx) => {
              const existing = await tx.beneficiary.findUnique({ where: { document: r.benDoc } });
              const data = {
                fullName: r.benName,
                status: r.statusRaw || null,
                isEnabled: enabled,
                ...(r.benExtra ? { extra: r.benExtra } : {}),
              };
              let beneficiary;
              let created = false;
              if (existing) {
                beneficiary = await tx.beneficiary.update({ where: { id: existing.id }, data });
              } else {
                beneficiary = await tx.beneficiary.create({ data: { document: r.benDoc, ...data } });
                created = true;
              }

              if (r.proxyDoc) {
                await tx.proxy.upsert({
                  where: { beneficiaryId_document: { beneficiaryId: beneficiary.id, document: r.proxyDoc } },
                  update: {
                    fullName: r.proxyName || r.proxyDoc,
                    isAuthorized: parseBool(r.proxyAuthRaw),
                    ...(r.proxyExtra ? { extra: r.proxyExtra } : {}),
                  },
                  create: {
                    beneficiaryId: beneficiary.id,
                    document: r.proxyDoc,
                    fullName: r.proxyName || r.proxyDoc,
                    isAuthorized: parseBool(r.proxyAuthRaw),
                    ...(r.proxyExtra ? { extra: r.proxyExtra } : {}),
                  },
                });
              }
              return created;
            });
            if (result) createdRows++; else updatedRows++;
            processedRows++;
          } catch (e: any) {
            errors.push({ row: r.rowNumber, message: `Error al guardar: ${e?.message || 'desconocido'}` });
          }
        }
      }

      const status = errors.length > 0 ? ImportStatus.COMPLETED_WITH_ERRORS : ImportStatus.COMPLETED;
      const finished = await this.prisma.importRun.update({
        where: { id: run.id },
        data: {
          status,
          totalRows,
          processedRows,
          createdRows,
          updatedRows,
          errorRows: errors.length,
          errors: errors.slice(0, 500) as any,
          finishedAt: new Date(),
        },
      });
      return finished;
    } catch (e: any) {
      await this.prisma.importRun.update({
        where: { id: run.id },
        data: {
          status: ImportStatus.FAILED,
          totalRows,
          processedRows,
          createdRows,
          updatedRows,
          errorRows: errors.length,
          errors: ([...errors, { row: 0, message: e?.message || 'Error al procesar el archivo' }]).slice(0, 500) as any,
          finishedAt: new Date(),
        },
      });
      throw e instanceof BadRequestException ? e : new BadRequestException(e?.message || 'Error al importar el archivo');
    }
  }
}
