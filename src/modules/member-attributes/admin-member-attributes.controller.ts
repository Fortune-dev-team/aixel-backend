import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../auth/enums/user-role.enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { AssignMemberAttributeDto } from './dto/assign-member-attribute.dto';
import { UpdateMentorAvailabilityDto } from './dto/update-mentor-availability.dto';
import { MemberAttributesService } from './member-attributes.service';

@Controller('admin/member-attributes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminMemberAttributesController {
  constructor(private readonly service: MemberAttributesService) {}

  @Get()
  list() {
    return this.service.listForAdmin();
  }

  @Post()
  assign(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AssignMemberAttributeDto,
  ) {
    return this.service.assignForAdmin(admin.id, dto);
  }

  @Patch(':id/mentor-status')
  updateMentorAvailability(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMentorAvailabilityDto,
  ) {
    return this.service.updateMentorAvailability(admin.id, id, dto);
  }
}
