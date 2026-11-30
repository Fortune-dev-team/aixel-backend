import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { DashboardsController } from './dashboards.controller';
import { DashboardsService } from './dashboards.service';

@Module({
  imports: [AuthModule, PrismaModule],

  controllers: [DashboardsController],

  providers: [
    DashboardsService
  ],
})
export class DashboardsModule {}
