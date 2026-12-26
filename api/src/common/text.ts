import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Length, NotContains } from 'class-validator';

// Typed text: spaces around it are removed, and PostgreSQL cannot store the null character
export const Text = (min: number, max: number) =>
  applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    IsString(),
    Length(min, max),
    NotContains('\u0000'),
  );
