import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { AuditController, AuditExportsController } from './audit.controller';
import { AuditService } from './audit.service';

@Module({
  imports: [AuthModule, PrismaModule],

  controllers: [AuditController, AuditExportsController],

  providers: [
    AuditService
  ],

  exports: [AuditService],
})
export class AuditModule {}
