import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';

import { InterventionsController } from './interventions.controller';
import { InterventionsService } from './interventions.service';

@Module({
  imports: [AuthModule, AuditModule, PrismaModule],

  controllers: [InterventionsController],

  providers: [
    InterventionsService
  ],
})
export class InterventionsModule {}
