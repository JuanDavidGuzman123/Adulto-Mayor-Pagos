import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CreateOfficeDto, UpdateUserStatusDto } from './dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class UsersController {
  constructor(private users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Post('offices')
  createOffice(@Body() dto: CreateOfficeDto) {
    return this.users.createOffice(dto);
  }

  @Get('offices/template')
  async template(@Res() res: Response) {
    const buf = await this.users.downloadTemplate();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="plantilla_oficinas.xlsx"');
    res.send(buf);
  }

  @Post('offices/bulk-preview')
  @UseInterceptors(FileInterceptor('file'))
  bulkPreview(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Archivo requerido');
    return this.users.bulkPreview(file.buffer);
  }

  @Post('offices/bulk-confirm')
  @UseInterceptors(FileInterceptor('file'))
  bulkConfirm(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Archivo requerido');
    return this.users.bulkConfirm(file.buffer);
  }

  @Patch(':id/status')
  setStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto) {
    return this.users.setStatus(id, dto.isActive);
  }

  @Patch(':id/reset-password')
  resetPassword(@Param('id') id: string) {
    return this.users.resetPassword(id);
  }
}
