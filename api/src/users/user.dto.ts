import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IsBoolean, IsEnum, ValidateIf } from 'class-validator';

export class UserEdit {
  // Optional, but null is not accepted
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(Role)
  @ApiPropertyOptional({ enum: Role })
  role?: Role;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  @ApiPropertyOptional()
  disabled?: boolean;
}
