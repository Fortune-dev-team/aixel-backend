import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { RenewalsService } from './renewals.service';
import {
  AdminRenewalsController,
  MemberAttributeRenewalsController,
  RenewalsController,
} from './renewals.controller';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [
    RenewalsController,
    MemberAttributeRenewalsController,
    AdminRenewalsController
  ],
  providers: [
    RenewalsService
  ],
  exports: [RenewalsService],
})
export class RenewalsModule {}
