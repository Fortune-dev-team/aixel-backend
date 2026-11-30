import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PretestController } from './pretest.controller';
import { PretestService } from './pretest.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [PretestController],
  providers: [
    PretestService
  ],
})
export class PretestModule {}
