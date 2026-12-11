import { IsBoolean, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(6)
  temporaryPassword!: string;
}

export class CreateOfficeDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string; // nombre de la oficina

  @IsString()
  @IsNotEmpty()
  username!: string;
}
