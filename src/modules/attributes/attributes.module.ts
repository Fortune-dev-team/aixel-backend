import { PrismaModule } from '../../database/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminLevelsController } from './admin-levels.controller';
import { AdminLevelsService } from './admin-levels.service';
import { AdminAttributeCategoriesController } from './admin-attribute-categories.controller';
import { AdminAttributeCategoriesService } from './admin-attribute-categories.service';
import { AdminAttributesController } from './admin-attributes.controller';
import { AdminAttributesService } from './admin-attributes.service';
import { AttributeCategoriesController } from './attribute-categories.controller';
import { AttributesController } from './attributes.controller';
import { AttributesService } from './attributes.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [
    AttributesController,
    AttributeCategoriesController,
    AdminAttributesController,
    AdminAttributeCategoriesController,
    AdminLevelsController
  ],
  providers: [
    AttributesService,
    AdminAttributesService,
    AdminAttributeCategoriesService,
    AdminLevelsService
  ],
})
export class AttributesModule {}
