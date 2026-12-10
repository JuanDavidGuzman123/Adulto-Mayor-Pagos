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

  @Get('export/payments')
  async export(@Query('periodId') periodId: string | undefined, @Query('period') period: string | undefined, @Res() res: Response) {
    const id = periodId || period;
    const buf = await this.service.exportPayments(id);
    const name = id ? `pagos_periodo.xlsx` : 'pagos.xlsx';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    res.send(buf);
  }
}
