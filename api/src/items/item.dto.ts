import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { maxPriceCents } from '../common/money';
import { IsBase64, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class ItemInput {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @ApiProperty()
  name: string;

  @IsInt()
  @Min(0)
  @Max(maxPriceCents)
  @ApiProperty()
  priceCents: number;
}

export class ItemEdit extends ItemInput {
  @IsInt()
  @Min(0)
  @ApiProperty()
  version: number;
}

export class ImageInput {
  @IsBase64()
  @MaxLength(2_800_000)
  @ApiProperty({ description: 'JPEG, PNG or WebP as base64, up to 2 MB' })
  data: string;
}

export class IdParam {
  // Larger numbers do not fit in the database column
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  id: number;
}
