import { Controller, Get, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { ImportsService } from './imports.service';

@Controller('imports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class ImportsController {
  constructor(private service: ImportsService) {}

  @Get('last')
  last() {
    return this.service.last();
  }

  @Get()
  list() {
    return this.service.list();
  }

  @Post('beneficiaries')
  @UseInterceptors(FileInterceptor('file'))
  importBeneficiaries(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    return this.service.importBeneficiaries(file, req.user.sub);
  }
}
