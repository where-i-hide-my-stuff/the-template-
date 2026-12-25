import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, Max, Min, ValidateIf } from 'class-validator';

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

export class UserId {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  id: number;
}
