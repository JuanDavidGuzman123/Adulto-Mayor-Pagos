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

    // La habilitación real depende de los campos importados del Excel.
    // Si no hay información de estado, se marca para revisión.
    let eligibility: 'HABILITADO' | 'NO_HABILITADO' | 'REQUIERE_REVISION' = 'REQUIERE_REVISION';
    if (beneficiary.isEnabled === true) eligibility = 'HABILITADO';
    if (beneficiary.isEnabled === false) eligibility = 'NO_HABILITADO';

    return {
      result: 'ENCONTRADO' as const,
      eligibility,
      beneficiary: {
        id: beneficiary.id,
        document: beneficiary.document,
        fullName: beneficiary.fullName,
        status: beneficiary.status,
        isEnabled: beneficiary.isEnabled,
        notes: beneficiary.notes,
        proxies: beneficiary.proxies.map((p) => ({
          id: p.id,
          document: p.document,
          fullName: p.fullName,
          isAuthorized: p.isAuthorized,
          validUntil: p.validUntil,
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
