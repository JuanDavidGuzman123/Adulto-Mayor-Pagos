import { IsDateString, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ClaimantType } from '@prisma/client';

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  beneficiaryDocument!: string;

  @IsString()
  @IsNotEmpty()
  paymentPeriod!: string;

  @IsDateString()
  paymentDate!: string;

  @IsEnum(ClaimantType)
  claimantType!: ClaimantType;

  @IsString()
  @IsNotEmpty()
  claimantDocument!: string;
}
