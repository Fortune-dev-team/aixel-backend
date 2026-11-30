import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [AuthModule, PrismaModule],

  controllers: [NotificationsController],

  providers: [
    NotificationsService
  ],

  exports: [NotificationsService],
})
export class NotificationsModule {}
