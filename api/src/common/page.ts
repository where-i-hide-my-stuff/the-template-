import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';

export class Page {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  @ApiPropertyOptional({ default: 1 })
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({ default: 20 })
  limit: number = 20;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiPropertyOptional({ description: 'The id of the last row you have. Fast in long lists; used instead of page' })
  after?: number;
}

// Reads one extra row, to know whether there is a next page
export function pageQuery<Where extends object>({ page, limit, after }: Page, order: 'asc' | 'desc', where: Where) {
  const start = after === undefined ? {} : { id: order === 'asc' ? { gt: after } : { lt: after } };
  return {
    where: { ...where, ...start },
    orderBy: { id: order },
    skip: after === undefined ? (page - 1) * limit : 0,
    take: limit + 1,
  };
}

export const toPage = <Row>(rows: Row[], { limit }: Page) => ({
  items: rows.slice(0, limit),
  hasMore: rows.length > limit,
});
