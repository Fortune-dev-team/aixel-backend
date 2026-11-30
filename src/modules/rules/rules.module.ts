import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { RulesController } from './rules.controller';
import { RulesService } from './rules.service';

@Module({
  imports: [AuthModule, PrismaModule],

  controllers: [RulesController],

  providers: [
    RulesService
  ],
})
export class RulesModule {}
