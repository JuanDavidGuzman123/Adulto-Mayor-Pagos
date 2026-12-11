import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class ReportsController {
  constructor(private service: ReportsService) {}

  @Get('summary')
  summary(@Query('periodId') periodId?: string, @Query('period') period?: string) {
    return this.service.summary(periodId || period);
  }

  @Get('by-office')
  byOffice(@Query('periodId') periodId?: string) {
    return this.service.summaryByOffice(periodId);
  }

  @Get('operations')
  operations(
    @Query('periodId') periodId?: string,
    @Query('officeId') officeId?: string,
    @Query('beneficiaryDocument') beneficiaryDocument?: string,
  ) {
    return this.service.operations({ periodId, officeId, beneficiaryDocument });
  }

  @Get('export/payments')
  async export(
    @Query('periodId') periodId: string | undefined,
    @Query('officeId') officeId: string | undefined,
    @Query('beneficiaryDocument') beneficiaryDocument: string | undefined,
    @Query('period') period: string | undefined,
    @Res() res: Response,
  ) {
    const id = periodId || period;
    const buf = await this.service.exportPayments({ periodId: id, officeId, beneficiaryDocument });
    const name = 'pagos_operaciones.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    res.send(buf);
  }
}
