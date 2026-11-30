import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MemberAttributesController } from './member-attributes.controller';
import { MemberAttributesService } from './member-attributes.service';
import { ProfileController } from './profile.controller';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [MemberAttributesController, ProfileController],
  providers: [
    MemberAttributesService
  ],
})
export class MemberAttributesModule {}
