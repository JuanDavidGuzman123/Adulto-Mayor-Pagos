import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ClaimantType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  async list() {
    return this.prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        beneficiary: { select: { document: true, fullName: true } },
        registeredBy: { select: { fullName: true, username: true } },
      },
    });
  }

  async create(dto: CreatePaymentDto, userId: string) {
    const beneficiaryDoc = dto.beneficiaryDocument.trim();
    const claimantDoc = dto.claimantDocument.trim();

    const beneficiary = await this.prisma.beneficiary.findUnique({
      where: { document: beneficiaryDoc },
      include: { proxies: true },
    });
    if (!beneficiary) throw new NotFoundException('Beneficiario no encontrado');

    // El periodo se toma automáticamente del periodo activo (el de la última importación de Excel).
    let activePeriod = await this.prisma.paymentPeriod.findFirst({ where: { isActive: true }, orderBy: { startedAt: 'desc' } });
    if (!activePeriod) {
      // Compatibilidad: si ya hubo importaciones antes de esta función, crear periodo desde la última importación.
      const lastImport = await this.prisma.importRun.findFirst({ orderBy: { createdAt: 'desc' } });
      if (lastImport) {
        await this.prisma.paymentPeriod.updateMany({ where: { isActive: true }, data: { isActive: false, endedAt: new Date() } });
        activePeriod = await this.prisma.paymentPeriod.create({
          data: { name: lastImport.fileName || 'Periodo importado', isActive: true, startedAt: lastImport.createdAt, importRunId: lastImport.id },
        });
      } else {
        throw new BadRequestException('No hay un periodo activo. Importe el archivo Excel para iniciar un periodo.');
      }
    }

    // El pago solo lo puede reclamar un apoderado asociado al beneficiario.
    const claimantType = ClaimantType.APODERADO;
    const proxy = beneficiary.proxies.find((p) => p.document === claimantDoc);
    if (!proxy) {
      throw new BadRequestException('El apoderado no está asociado a este beneficiario');
    }
    if (proxy.isAuthorized === false) {
      throw new BadRequestException('El apoderado no tiene autorización vigente');
    }
    // Si isAuthorized es null (sin dato en el Excel), se permite por asociación+documento,
    // pero la asesora debe verificar físicamente la autorización.

    // Anti-duplicado por (beneficiario, periodo). También respaldado por restricción única en BD.
    const existing = await this.prisma.payment.findUnique({
      where: { beneficiaryId_paymentPeriodId: { beneficiaryId: beneficiary.id, paymentPeriodId: activePeriod.id } },
    });
    if (existing) {
      throw new ConflictException('Este beneficiario ya tiene un pago registrado para este periodo');
    }

    try {
      return await this.prisma.payment.create({
        data: {
          beneficiaryId: beneficiary.id,
          paymentPeriodId: activePeriod.id,
          paymentPeriod: activePeriod.name,
          paymentDate: new Date(dto.paymentDate),
          claimantType,
          claimantDocument: claimantDoc,
          registeredById: userId,
        },
        include: { beneficiary: { select: { document: true, fullName: true } } },
      });
    } catch (e: any) {
      // Respaldo ante condición de carrera (doble clic / solicitudes simultáneas)
      if (e?.code === 'P2002') {
        throw new ConflictException('Este beneficiario ya tiene un pago registrado para este periodo');
      }
      throw e;
    }
  }
}
