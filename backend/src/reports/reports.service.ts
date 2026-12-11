import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

function monthName(date: Date) {
  return date.toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function formatRange(start: Date, end: Date | null) {
  const s = monthName(start);
  const e = monthName(end ?? new Date());
  if (s === e) return s;
  return `de ${s} a ${e}`;
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async summary(periodId?: string) {
    const where = periodId ? { paymentPeriodId: periodId } : {};
    const [totalPayments, byPeriod, byUser, recent, periods] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.groupBy({ by: ['paymentPeriodId'], where, _count: { _all: true } }),
      this.prisma.payment.groupBy({ by: ['registeredById'], where, _count: { _all: true } }),
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          beneficiary: { select: { document: true, fullName: true } },
          registeredBy: { select: { fullName: true, username: true } },
          period: { select: { id: true, name: true, startedAt: true, endedAt: true, isActive: true } },
        },
      }),
      this.prisma.paymentPeriod.findMany({ orderBy: { startedAt: 'desc' } }),
    ]);

    const users = await this.prisma.user.findMany({
      where: { id: { in: byUser.map((x) => x.registeredById) } },
      select: { id: true, fullName: true, username: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));
    const countMap = new Map(byPeriod.map((p) => [p.paymentPeriodId, p._count._all]));

    const byPeriodRows = periods
      .map((p) => ({
        periodId: p.id,
        period: p.name,
        range: formatRange(p.startedAt, p.endedAt),
        startedAt: p.startedAt,
        endedAt: p.endedAt,
        isActive: p.isActive,
        total: countMap.get(p.id) ?? 0,
      }))
      .filter((p) => (periodId ? p.periodId === periodId : true));

    // Si hay pagos sin periodo en el mapa (no debería), los ignoramos.

    return {
      totalPayments,
      byPeriod: byPeriodRows,
      byUser: byUser.map((u) => ({ user: userMap.get(u.registeredById) ?? { id: u.registeredById }, total: u._count._all })),
      recent,
      notes: {
        pendingPayments: 'No calculable sin definir la fuente que indique quién debía recibir el pago en el periodo.',
        consultations: 'No se registra métrica de consultas para mantener el aplicativo simple (puede habilitarse).',
      },
    };
  }

  
  /// Metodos nuevos: resumen por oficina y consulta de pagos por oficina/periodo

  async summaryByOffice(periodId?: string) {
    const where = periodId ? { paymentPeriodId: periodId } : {};
    const [totalPayments, byOffice, periods] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.groupBy({ by: ["registeredById"], where, _count: { _all: true } }),
      this.prisma.paymentPeriod.findMany({ orderBy: { startedAt: "desc" } }),
    ]);

    const users = await this.prisma.user.findMany({
      where: { id: { in: byOffice.map((x) => x.registeredById) } },
      select: { id: true, fullName: true, username: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    const officeRows = byOffice.map((o) => ({
      officeId: o.registeredById,
      officeName: userMap.get(o.registeredById)?.fullName || userMap.get(o.registeredById)?.username || o.registeredById,
      totalPayments: o._count._all,
    })).sort((a, b) => b.totalPayments - a.totalPayments);

    return {
      totalPayments,
      offices: officeRows,
      periods,
    };
  }

  async paymentsByOffice(periodId?: string, officeId?: string) {
    const where: any = {};
    if (periodId) { where.paymentPeriodId = periodId; }
    if (officeId) { where.registeredById = officeId; }

    const payments = await this.prisma.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        beneficiary: { select: { document: true, fullName: true } },
        registeredBy: { select: { fullName: true, username: true } },
        period: { select: { id: true, name: true, startedAt: true, endedAt: true } },
      },
    });

    return payments;
  }

  async operations(filters: { periodId?: string; officeId?: string; beneficiaryDocument?: string }) {
    const where: any = {};
    if (filters.periodId) where.paymentPeriodId = filters.periodId;
    if (filters.officeId) where.registeredById = filters.officeId;
    if (filters.beneficiaryDocument) {
      where.beneficiary = { document: { contains: filters.beneficiaryDocument.trim() } };
    }
    const [rows, periods, offices] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 500,
        include: {
          beneficiary: { select: { document: true, fullName: true } },
          registeredBy: { select: { id: true, fullName: true, username: true } },
          period: { select: { id: true, name: true, startedAt: true, endedAt: true, isActive: true } },
        },
      }),
      this.prisma.paymentPeriod.findMany({ orderBy: { startedAt: 'desc' } }),
      this.prisma.user.findMany({ orderBy: { fullName: 'asc' }, select: { id: true, fullName: true, username: true, role: true } }),
    ]);
    const total = await this.prisma.payment.count({ where });
    return { total, rows, periods, offices };
  }

  async exportPayments(filters: { periodId?: string; officeId?: string; beneficiaryDocument?: string }): Promise<Buffer> {
    const where: any = {};
    if (filters.periodId) where.paymentPeriodId = filters.periodId;
    if (filters.officeId) where.registeredById = filters.officeId;
    if (filters.beneficiaryDocument) where.beneficiary = { document: { contains: filters.beneficiaryDocument.trim() } };

    const payments = await this.prisma.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        beneficiary: { select: { document: true, fullName: true } },
        registeredBy: { select: { fullName: true, username: true } },
        period: { select: { name: true, startedAt: true, endedAt: true } },
      },
    });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Pagos');
    ws.columns = [
      { header: 'Periodo', key: 'period', width: 34 },
      { header: 'Rango', key: 'range', width: 28 },
      { header: 'Fecha pago', key: 'date', width: 14 },
      { header: 'Documento beneficiario', key: 'benDoc', width: 20 },
      { header: 'Nombre beneficiario', key: 'benName', width: 36 },
      { header: 'Tipo reclamante', key: 'type', width: 16 },
      { header: 'Documento reclamante', key: 'claimantDoc', width: 20 },
      { header: 'Oficina que registra', key: 'office', width: 30 },
      { header: 'Usuario', key: 'username', width: 20 },
      { header: 'Fecha registro', key: 'createdAt', width: 20 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const p of payments) {
      ws.addRow({
        period: p.period?.name ?? p.paymentPeriod,
        range: p.period ? formatRange(p.period.startedAt, p.period.endedAt) : '',
        date: p.paymentDate.toISOString().slice(0, 10),
        benDoc: p.beneficiary.document,
        benName: p.beneficiary.fullName,
        type: p.claimantType,
        claimantDoc: p.claimantDocument,
        office: p.registeredBy?.fullName || 'Sin oficina identificada',
        username: p.registeredBy?.username || '',
        createdAt: p.createdAt.toISOString(),
      });
    }
    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

}
