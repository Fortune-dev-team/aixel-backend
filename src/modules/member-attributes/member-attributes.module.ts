import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminMemberAttributesController } from './admin-member-attributes.controller';
import { MemberAttributesController } from './member-attributes.controller';
import { MemberAttributesService } from './member-attributes.service';
import { ProfileController } from './profile.controller';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [
    AdminMemberAttributesController,
    MemberAttributesController,
    ProfileController,
  ],
  providers: [
    MemberAttributesService
  ],
})
export class MemberAttributesModule {}
