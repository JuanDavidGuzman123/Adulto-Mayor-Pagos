import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BeneficiariesService } from './beneficiaries.service';

@Controller('beneficiaries')
@UseGuards(JwtAuthGuard)
export class BeneficiariesController {
  constructor(private service: BeneficiariesService) {}

  @Get('by-document/:document')
  byDocument(@Param('document') document: string) {
    return this.service.findByDocument(document);
  }
}
