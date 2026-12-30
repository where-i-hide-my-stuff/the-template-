import { Global, Module } from '@nestjs/common';
import { CleanupService } from './cleanup.service';
import { Features } from './features';

@Global()
@Module({ providers: [CleanupService, Features], exports: [Features] })
export class CommonModule {}
