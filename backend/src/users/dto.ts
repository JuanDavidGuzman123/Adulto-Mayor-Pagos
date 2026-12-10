import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(6)
  temporaryPassword!: string;
}
