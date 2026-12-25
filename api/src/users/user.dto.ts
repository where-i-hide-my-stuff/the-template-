import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, Max, Min, ValidateIf } from 'class-validator';

export class UserEdit {
  // Optional, but null is not accepted
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(Role)
  role?: Role;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  disabled?: boolean;
}

export class UserId {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id: number;
}
