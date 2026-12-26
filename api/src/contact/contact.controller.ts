import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import { IsEmail, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Public, Roles } from '../auth/auth.guard';
import { Page } from '../common/page';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { texts } from '../mail/texts';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class ContactInput {
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  @ApiProperty()
  name: string;

  @IsEmail()
  @ApiProperty()
  email: string;

  @Transform(trim)
  @IsString()
  @Length(5, 2000)
  @ApiProperty()
  message: string;

  // A hidden field that people never see. Spam robots fill it in
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  website?: string;
}

class MessageId {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  @ApiProperty()
  id: number;
}

@Controller('contact')
export class ContactController {
  constructor(
    private db: PrismaService,
    private mail: MailService,
  ) {}

  @Public()
  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async send(@Body() { name, email, message, website }: ContactInput) {
    // Robots get the same answer, so they learn nothing
    if (website) return { ok: true };
    await this.db.contactMessage.create({ data: { name, email, message } });
    const to = process.env.CONTACT_EMAIL || process.env.ADMIN_EMAIL;
    if (to) this.mail.send(to, ...texts(process.env.MAIL_LANGUAGE).contact(name, email, message));
    return { ok: true };
  }

  @Get()
  @Roles('ADMIN', 'STAFF')
  async list(@Query() { page, limit }: Page) {
    const rows = await this.db.contactMessage.findMany({
      orderBy: { id: 'desc' },
      skip: (page - 1) * limit,
      take: limit + 1,
    });
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  @Delete(':id')
  @Roles('ADMIN', 'STAFF')
  async remove(@Param() { id }: MessageId) {
    await this.db.contactMessage.delete({ where: { id } });
    return { ok: true };
  }
}
