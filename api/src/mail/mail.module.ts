import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service';

// Global: every feature can send email without importing this module
@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
