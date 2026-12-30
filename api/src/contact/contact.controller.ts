import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { CurrentUser, Public, Roles } from '../auth/auth.guard';
import { audit } from '../common/audit';
import { IdParam } from '../common/id';
import { Page, pageQuery, toPage } from '../common/page';
import { Text } from '../common/text';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { texts } from '../mail/texts';

class ContactInput {
  @Text(1, 100)
  @ApiProperty()
  name: string;

  @IsEmail()
  @ApiProperty()
  email: string;

  @Text(5, 2000)
  @ApiProperty()
  message: string;

  // A hidden field that people never see. Spam robots fill it in
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  website?: string;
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
    if (to) this.mail.send(to, ...texts(process.env.MAIL_LANGUAGE || 'en').contact(name, email, message));
    return { ok: true };
  }

  @Get()
  @Roles('ADMIN', 'STAFF')
  async list(@Query() page: Page) {
    return toPage(await this.db.contactMessage.findMany(pageQuery(page, 'desc', {})), page);
  }

  @Delete(':id')
  @Roles('ADMIN', 'STAFF')
  async remove(@Req() { user }: { user: CurrentUser }, @Param() { id }: IdParam) {
    await this.db.$transaction(async (tx) => {
      await tx.contactMessage.delete({ where: { id } });
      await audit(tx, 'contact.deleted', user.id, id);
    });
    return { ok: true };
  }
}
