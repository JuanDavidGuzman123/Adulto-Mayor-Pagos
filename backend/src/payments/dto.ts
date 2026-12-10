import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ClaimantType } from '@prisma/client';

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  beneficiaryDocument!: string;

  @IsOptional()
  @IsString()
  paymentPeriod?: string;

  @IsDateString()
  paymentDate!: string;

  @IsEnum(ClaimantType)
  claimantType!: ClaimantType;

  @IsString()
  @IsNotEmpty()
  claimantDocument!: string;
}
