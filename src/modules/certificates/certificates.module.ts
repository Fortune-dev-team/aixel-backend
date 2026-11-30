import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';

import { CertificatesService } from './certificates.service';
import {
  CertificatesController,
  PublicCertificatesController,
} from './certificates.controller';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [CertificatesController, PublicCertificatesController],
  providers: [
    CertificatesService
  ],
  exports: [CertificatesService],
})
export class CertificatesModule {}
