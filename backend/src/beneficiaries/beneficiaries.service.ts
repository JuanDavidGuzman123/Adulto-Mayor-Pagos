import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BeneficiariesService {
  constructor(private prisma: PrismaService) {}

  async findByDocument(document: string) {
    const doc = (document || '').trim();
    if (!doc) return { result: 'NO_ENCONTRADO' as const };

    const beneficiary = await this.prisma.beneficiary.findUnique({
      where: { document: doc },
      include: { proxies: true, payments: { orderBy: { createdAt: 'desc' }, take: 12 } },
    });

    if (!beneficiary) {
      return { result: 'NO_ENCONTRADO' as const, document: doc };
    }

    return {
      result: 'ENCONTRADO' as const,
      beneficiary: {
        id: beneficiary.id,
        document: beneficiary.document,
        fullName: beneficiary.fullName,
        status: beneficiary.status,
        isEnabled: beneficiary.isEnabled,
        notes: beneficiary.notes,
        extra: beneficiary.extra ?? null,
        proxies: beneficiary.proxies.map((p) => ({
          id: p.id,
          document: p.document,
          fullName: p.fullName,
          isAuthorized: p.isAuthorized,
          validUntil: p.validUntil,
          notes: p.notes,
          extra: p.extra ?? null,
        })),
        recentPayments: beneficiary.payments.map((p) => ({
          id: p.id,
          paymentPeriod: p.paymentPeriod,
          paymentDate: p.paymentDate,
          claimantType: p.claimantType,
        })),
      },
    };
  }
}
