export type Role = 'ADMIN' | 'ASESORA';

export interface User {
  id: string;
  fullName: string;
  document: string;
  username: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
}

export interface ProxyInfo {
  id: string;
  document: string;
  fullName: string;
  isAuthorized: boolean | null;
  validUntil: string | null;
  notes?: string | null;
  extra?: Record<string, unknown> | null;
}

export interface BeneficiaryResult {
  result: 'ENCONTRADO' | 'NO_ENCONTRADO';
  document?: string;
  beneficiary?: {
    id: string;
    document: string;
    fullName: string;
    status: string | null;
    isEnabled: boolean | null;
    notes: string | null;
    extra?: Record<string, unknown> | null;
    proxies: ProxyInfo[];
    recentPayments: Array<{ id: string; paymentPeriod: string; paymentDate: string; claimantType: 'BENEFICIARIO' | 'APODERADO' }>;
  };
}
