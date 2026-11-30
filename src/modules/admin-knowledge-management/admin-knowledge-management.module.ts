import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import {
  AdminKnowledgeManagementService,
} from './admin-knowledge-management.service';

import { AdminKnowledgeManagementController } from './admin-knowledge-management.controller';

@Module({
  imports: [AuthModule, PrismaModule],

  controllers: [AdminKnowledgeManagementController],

  providers: [
    AdminKnowledgeManagementService
  ],
})
export class AdminKnowledgeManagementModule {}
