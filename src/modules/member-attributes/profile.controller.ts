import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileResponseDto } from './dto/profile-response.dto';
import { MemberAttributesService } from './member-attributes.service';

@Controller('users/me/profile')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Profile')
@ApiBearerAuth()
export class ProfileController {
  constructor(private readonly service: MemberAttributesService) {}

  @Get()
  @ApiOkResponse({ type: ProfileResponseDto })
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyProfile(user.id);
  }

  @Patch()
  @ApiOkResponse({ type: ProfileResponseDto })
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.service.updateMyProfile(user.id, dto);
  }
}
