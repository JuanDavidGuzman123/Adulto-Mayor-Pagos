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
    const period = dto.paymentPeriod.trim();

    const beneficiary = await this.prisma.beneficiary.findUnique({
      where: { document: beneficiaryDoc },
      include: { proxies: true },
    });
    if (!beneficiary) throw new NotFoundException('Beneficiario no encontrado');
    if (beneficiary.isEnabled !== true) {
      throw new BadRequestException('El beneficiario no está habilitado para registrar el pago');
    }

    // Validación de quién reclama (el backend no confía en el frontend).
    if (dto.claimantType === ClaimantType.BENEFICIARIO) {
      if (claimantDoc !== beneficiary.document) {
        throw new BadRequestException('El documento no coincide con el beneficiario');
      }
    } else {
      const proxy = beneficiary.proxies.find((p) => p.document === claimantDoc);
      if (!proxy) {
        throw new BadRequestException('El apoderado no está asociado a este beneficiario');
      }
      if (proxy.isAuthorized === false) {
        throw new BadRequestException('El apoderado no tiene autorización vigente');
      }
      // Si isAuthorized es null (sin dato en el Excel), se permite solo por asociación+documento,
      // pero la asesora debe verificar físicamente. Esto se ajustará cuando se conozca el Excel real.
    }

    // Anti-duplicado por (beneficiario, periodo). También respaldado por restricción única en BD.
    const existing = await this.prisma.payment.findUnique({
      where: { beneficiaryId_paymentPeriod: { beneficiaryId: beneficiary.id, paymentPeriod: period } },
    });
    if (existing) {
      throw new ConflictException('Este beneficiario ya tiene un pago registrado para este periodo');
    }

    try {
      return await this.prisma.payment.create({
        data: {
          beneficiaryId: beneficiary.id,
          paymentPeriod: period,
          paymentDate: new Date(dto.paymentDate),
          claimantType: dto.claimantType,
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
