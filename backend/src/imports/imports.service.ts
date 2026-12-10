import { BadRequestException, Injectable } from '@nestjs/common';
import { ImportStatus, Role } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

/**
 * MAPEO DE COLUMNAS DEL EXCEL
 * --------------------------
 * IMPORTANTE: No se asume la estructura real del Excel.
 * Cuando se conozca el archivo real, ajustar estos nombres/índices.
 * Se aceptan varios alias por columna para tolerar encabezados comunes.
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
   * Regla (confirmada por defecto, segura):
   * - UPSERT por documento del beneficiario (actualiza datos; no borra pagos).
   * - Apoderados: se upsert por (beneficiaryId, documento). No se borran pagos.
   * - Filas sin documento de beneficiario o nombre: se reportan como error y no se guardan.
   * - Duplicados dentro del archivo: se procesa la primera aparición y se reportan las siguientes.
   * - Nunca se eliminan pagos ni importaciones previas.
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

      const headerRow = sheet.getRow(1);
      const headers: Record<string, number> = {};
      headerRow.eachCell((cell, col) => {
        const key = normalizeHeader(cellText(cell.value));
        if (key) headers[key] = col;
      });

      const findCol = (aliases: string[]) => {
        for (const a of aliases) { const k = normalizeHeader(a); if (headers[k]) return headers[k]; }
        return undefined;
      };

      const colBenDoc = findCol(COLUMN_ALIASES.beneficiaryDocument);
      const colBenName = findCol(COLUMN_ALIASES.beneficiaryName);
      if (!colBenDoc || !colBenName) {
        throw new BadRequestException(
          'No se encontraron las columnas obligatorias de beneficiario (documento y nombre). ' +
          'Verifique los encabezados del Excel. Encabezados detectados: ' + Object.keys(headers).join(', '),
        );
      }
      const colBenStatus = findCol(COLUMN_ALIASES.beneficiaryStatus);
      const colProxyDoc = findCol(COLUMN_ALIASES.proxyDocument);
      const colProxyName = findCol(COLUMN_ALIASES.proxyName);
      const colProxyAuth = findCol(COLUMN_ALIASES.proxyAuthorized);

      const seenDocs = new Set<string>();

      // Procesar por lotes para no bloquear por demasiadas promesas simultáneas.
      const rows: Array<{ rowNumber: number; benDoc: string; benName: string; statusRaw: string; proxyDoc: string; proxyName: string; proxyAuthRaw: string }> = [];
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const benDoc = cellText(row.getCell(colBenDoc).value);
        const benName = cellText(row.getCell(colBenName).value);
        const statusRaw = colBenStatus ? cellText(row.getCell(colBenStatus).value) : '';
        const proxyDoc = colProxyDoc ? cellText(row.getCell(colProxyDoc).value) : '';
        const proxyName = colProxyName ? cellText(row.getCell(colProxyName).value) : '';
        const proxyAuthRaw = colProxyAuth ? cellText(row.getCell(colProxyAuth).value) : '';
        // Saltar filas totalmente vacías
        if (!benDoc && !benName && !proxyDoc && !proxyName) return;
        rows.push({ rowNumber, benDoc, benName, statusRaw, proxyDoc, proxyName, proxyAuthRaw });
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
                  },
                  create: {
                    beneficiaryId: beneficiary.id,
                    document: r.proxyDoc,
                    fullName: r.proxyName || r.proxyDoc,
                    isAuthorized: parseBool(r.proxyAuthRaw),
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
        data: { status: ImportStatus.FAILED, totalRows, processedRows, createdRows, updatedRows, errorRows: errors.length, errors: ([...errors, { row: 0, message: e?.message || 'Error al procesar el archivo' }]).slice(0, 500) as any, finishedAt: new Date() },
      });
      throw e instanceof BadRequestException ? e : new BadRequestException(e?.message || 'Error al importar el archivo');
    }
  }
}

function parseEnabled(statusRaw: string): boolean | null {
  const n = normalizeHeader(statusRaw);
  if (!n) return null;
  // Valores comunes; se ajustarán al Excel real.
  const yes = ['si', 'habilitado', 'activo', 'apto', 'elegible', '1', 'true', 'x'];
  const no = ['no', 'inhabilitado', 'inactivo', 'no_apto', 'no_elegible', '0', 'false', 'fallecido', 'retirado'];
  if (yes.includes(n)) return true;
  if (no.includes(n)) return false;
  return null; // desconocido => requiere revisión
}
