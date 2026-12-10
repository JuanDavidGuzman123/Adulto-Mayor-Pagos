import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async summary(period?: string) {
    const where = period ? { paymentPeriod: period } : {};
    const [totalPayments, byPeriod, byUser, recent] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.groupBy({ by: ['paymentPeriod'], _count: { _all: true }, orderBy: { paymentPeriod: 'desc' } }),
      this.prisma.payment.groupBy({ by: ['registeredById'], where, _count: { _all: true } }),
      this.prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, take: 50, include: { beneficiary: { select: { document: true, fullName: true } }, registeredBy: { select: { fullName: true, username: true } } } }),
    ]);

    const users = await this.prisma.user.findMany({ where: { id: { in: byUser.map((x) => x.registeredById) } }, select: { id: true, fullName: true, username: true } });
    const userMap = new Map(users.map((u) => [u.id, u]));

    return {
      totalPayments,
      byPeriod: byPeriod.map((p) => ({ period: p.paymentPeriod, total: p._count._all })),
      byUser: byUser.map((u) => ({ user: userMap.get(u.registeredById) ?? { id: u.registeredById }, total: u._count._all })),
      recent,
      // "Pagos pendientes" / "beneficiarios consultados" no se calculan sin definición adicional
      // (se documenta en el README/decisiones pendientes).
      notes: {
        pendingPayments: 'No calculable sin definir la fuente que indique quién debía recibir el pago en el periodo.',
        consultations: 'No se registra métrica de consultas para mantener el aplicativo simple (puede habilitarse).',
      },
    };
  }

  async exportPayments(period?: string): Promise<Buffer> {
    const where = period ? { paymentPeriod: period } : {};
    const payments = await this.prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, include: { beneficiary: { select: { document: true, fullName: true } }, registeredBy: { select: { fullName: true, username: true } } } });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Pagos');
    ws.columns = [
      { header: 'Periodo', key: 'period', width: 16 },
      { header: 'Fecha pago', key: 'date', width: 14 },
      { header: 'Documento beneficiario', key: 'benDoc', width: 20 },
      { header: 'Nombre beneficiario', key: 'benName', width: 36 },
      { header: 'Tipo reclamante', key: 'type', width: 16 },
      { header: 'Documento reclamante', key: 'claimantDoc', width: 20 },
      { header: 'Registrado por', key: 'user', width: 28 },
      { header: 'Fecha registro', key: 'createdAt', width: 20 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const p of payments) {
      ws.addRow({
        period: p.paymentPeriod,
        date: p.paymentDate.toISOString().slice(0, 10),
        benDoc: p.beneficiary.document,
        benName: p.beneficiary.fullName,
        type: p.claimantType,
        claimantDoc: p.claimantDocument,
        user: `${p.registeredBy.fullName} (${p.registeredBy.username})`,
        createdAt: p.createdAt.toISOString(),
      });
    }
    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }
}
