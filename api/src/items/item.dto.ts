import { Transform, Type } from 'class-transformer';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class ItemInput {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceCents: number;
}

export class ItemEdit extends ItemInput {
  @IsInt()
  @Min(0)
  version: number;
}

export class IdParam {
  // Larger numbers do not fit in the database column
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id: number;
}
