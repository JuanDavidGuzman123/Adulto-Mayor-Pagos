import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOfficeDto } from './dto';

function generateTempPassword(length = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789*#!@';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function normalizeUsername(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._-]+/g, '.')
    .replace(/\.+/g, '.')
    .replace(/^\.|\.$/g, '');
}

function safeName(value: unknown) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async list() {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
    return users.map((u) => ({
      id: u.id,
      fullName: u.fullName,
      document: u.document,
      username: u.username,
      role: u.role,
      isActive: u.isActive,
      mustChangePassword: u.mustChangePassword,
      createdAt: u.createdAt,
    }));
  }

  async setStatus(id: string, isActive: boolean) {
    const exists = await this.prisma.user.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException('Usuario no encontrado');
    return this.prisma.user.update({ where: { id }, data: { isActive }, select: { id: true, isActive: true } });
  }

  async resetPassword(id: string) {
    const exists = await this.prisma.user.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException('Usuario no encontrado');
    const temporaryPassword = generateTempPassword(12);
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);
    await this.prisma.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } });
    return { id: exists.id, username: exists.username, fullName: exists.fullName, temporaryPassword, mustChangePassword: true };
  }

  async createOffice(dto: CreateOfficeDto) {
    const fullName = safeName(dto.fullName);
    const username = normalizeUsername(dto.username);
    if (!fullName) throw new BadRequestException('El nombre de la oficina es obligatorio');
    if (!username) throw new BadRequestException('El nombre de usuario es obligatorio');

    const exists = await this.prisma.user.findUnique({ where: { username } });
    if (exists) throw new BadRequestException('Ya existe una cuenta con ese nombre de usuario');

    const temporaryPassword = generateTempPassword(12);
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);
    const user = await this.prisma.user.create({
      data: {
        fullName,
        document: null,
        username,
        passwordHash,
        role: 'ASESORA',
        isActive: true,
        mustChangePassword: true,
      },
    });

    return {
      user: {
        id: user.id,
        fullName: user.fullName,
        document: user.document,
        username: user.username,
        role: user.role,
        isActive: user.isActive,
        mustChangePassword: user.mustChangePassword,
        createdAt: user.createdAt,
      },
      temporaryPassword,
    };
  }

  async downloadTemplate(): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Oficinas');
    ws.columns = [
      { header: 'Nombre de la oficina', key: 'fullName', width: 36 },
      { header: 'Usuario', key: 'username', width: 28 },
    ];
    ws.getRow(1).font = { bold: true };
    ws.addRow({ fullName: 'Oficina Centro', username: 'oficina.centro' });
    ws.addRow({ fullName: 'Oficina Norte', username: 'oficina.norte' });
    ws.addRow({ fullName: 'Oficina Sur', username: 'oficina.sur' });
    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  async bulkPreview(buffer: Buffer) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const ws = wb.worksheets[0];
    if (!ws) throw new BadRequestException('El archivo no contiene hojas');

    // map headers
    const headerRow = ws.getRow(1);
    const headers: Record<string, number> = {};
    headerRow.eachCell((cell, col) => {
      const raw = String(cell.value ?? '').trim().toLowerCase();
      const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_');
      if (norm.includes('nombre') && norm.includes('oficina')) headers.fullName = col;
      else if (norm === 'usuario' || norm.includes('usuario')) headers.username = col;
    });
    // fallback by position
    if (!headers.fullName) headers.fullName = 1;
    if (!headers.username) headers.username = 2;

    const rows: Array<{ rowNumber: number; fullName: string; username: string; status: 'VALIDA' | 'ERROR'; errors: string[] }> = [];
    const seen = new Set<string>();

    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const fullName = safeName(row.getCell(headers.fullName).value);
      const usernameRaw = safeName(row.getCell(headers.username).value);
      const username = normalizeUsername(usernameRaw);
      // skip fully empty rows
      if (!fullName && !usernameRaw) return;

      const errors: string[] = [];
      if (!fullName) errors.push('El nombre de la oficina est? vac?o');
      if (!usernameRaw) errors.push('El usuario est? vac?o');
      else if (!username) errors.push('El usuario no es v?lido');

      if (username) {
        if (seen.has(username)) errors.push('Usuario duplicado en el archivo');
        seen.add(username);
      }

      rows.push({ rowNumber, fullName, username, status: errors.length ? 'ERROR' : 'VALIDA', errors });
    });

    // check existing usernames in DB
    const usernames = rows.filter(r => r.username).map(r => r.username);
    const existing = await this.prisma.user.findMany({ where: { username: { in: usernames } }, select: { username: true } });
    const existingSet = new Set(existing.map(u => u.username));
    for (const r of rows) {
      if (r.username && existingSet.has(r.username)) {
        r.errors.push('Ya existe una cuenta con ese usuario');
        r.status = 'ERROR';
      }
    }

    const validCount = rows.filter(r => r.status === 'VALIDA').length;
    const errorCount = rows.filter(r => r.status === 'ERROR').length;
    return { total: rows.length, validCount, errorCount, rows };
  }

  async bulkConfirm(buffer: Buffer) {
    const preview = await this.bulkPreview(buffer);
    const valids = preview.rows.filter(r => r.status === 'VALIDA');

    const created: Array<{ rowNumber: number; fullName: string; username: string; temporaryPassword: string }> = [];
    const failed: Array<{ rowNumber: number; fullName: string; username: string; errors: string[] }> = [];

    // create one by one to be safe and keep going on individual failures
    for (const r of valids) {
      try {
        const temporaryPassword = generateTempPassword(12);
        const passwordHash = await bcrypt.hash(temporaryPassword, 10);
        await this.prisma.user.create({
          data: {
            fullName: r.fullName,
            document: null,
            username: r.username,
            passwordHash,
            role: 'ASESORA',
            isActive: true,
            mustChangePassword: true,
          },
        });
        created.push({ rowNumber: r.rowNumber, fullName: r.fullName, username: r.username, temporaryPassword });
      } catch (e: any) {
        failed.push({ rowNumber: r.rowNumber, fullName: r.fullName, username: r.username, errors: [e?.code === 'P2002' ? 'Ya existe una cuenta con ese usuario' : 'No se pudo crear la cuenta'] });
      }
    }

    // include preview errors as failed (not created)
    for (const r of preview.rows.filter(r => r.status === 'ERROR')) {
      failed.push({ rowNumber: r.rowNumber, fullName: r.fullName, username: r.username, errors: r.errors });
    }

    return {
      total: preview.total,
      createdCount: created.length,
      failedCount: failed.length,
      created,
      failed,
    };
  }
}
