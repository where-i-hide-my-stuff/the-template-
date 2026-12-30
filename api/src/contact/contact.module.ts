import { Module } from '@nestjs/common';
import { ContactController } from './contact.controller';
import { ContactData } from './contact.data';

@Module({ controllers: [ContactController], providers: [ContactData] })
export class ContactModule {}
