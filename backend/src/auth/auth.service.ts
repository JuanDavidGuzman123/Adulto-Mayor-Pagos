import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, LoginDto, RegisterDto } from './dto';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  private sanitizeUser(u: { id: string; fullName: string; document: string | null; username: string; role: Role; isActive: boolean; mustChangePassword: boolean }) {
    return { id: u.id, fullName: u.fullName, document: u.document, username: u.username, role: u.role, isActive: u.isActive, mustChangePassword: u.mustChangePassword };
  }

  private tokenFor(user: { id: string; role: Role; username: string; mustChangePassword: boolean }) {
    return this.jwt.sign({ sub: user.id, role: user.role, username: user.username, mustChangePassword: user.mustChangePassword });
  }

  async register(dto: RegisterDto) {
    if (dto.password !== dto.confirmPassword) throw new BadRequestException('Las contrase?as no coinciden');
    const document = dto.document?.trim() || null;
    const username = dto.username.trim().toLowerCase();
    const or: any[] = [{ username }];
    if (document) or.push({ document });
    const exists = await this.prisma.user.findFirst({ where: { OR: or } });
    if (exists) throw new BadRequestException('El usuario o documento ya est? registrado');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        document,
        username,
        passwordHash,
        role: Role.ASESORA, // siempre asesora; no asignable por el usuario
        isActive: true,
        mustChangePassword: false,
      },
    });
    return { user: this.sanitizeUser(user), accessToken: this.tokenFor(user) };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { username: dto.username.trim().toLowerCase() } });
    if (!user) throw new UnauthorizedException('Usuario o contrase?a incorrectos');
    if (!user.isActive) throw new UnauthorizedException('La cuenta est? suspendida. Contacte al administrador.');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Usuario o contrase?a incorrectos');
    return { user: this.sanitizeUser(user), accessToken: this.tokenFor(user) };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Sesi?n no v?lida');
    return this.sanitizeUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Sesi?n no v?lida');
    const ok = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!ok) throw new BadRequestException('La contrase?a actual no es correcta');
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('La nueva contrase?a debe ser diferente');
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const updated = await this.prisma.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } });
    return { user: this.sanitizeUser(updated), accessToken: this.tokenFor(updated) };
  }
}
