import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GoalsController } from './goals.controller';
import { GoalsService } from './goals.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [GoalsController],
  providers: [
    GoalsService
  ],
})
export class GoalsModule {}
