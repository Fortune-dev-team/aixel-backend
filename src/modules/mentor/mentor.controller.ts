import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { MentorService } from './mentor.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../auth/enums/user-role.enum';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Mentor')
@ApiBearerAuth()
export class MentorController {
  constructor(private readonly mentorService: MentorService) {}

  @Get('mentor/mentees/:id')
  @Roles(UserRole.MENTOR)
  getMenteeSummary(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mentorService.getMenteeSummary(id, user);
  }

  @Get('mentor/rubrics')
  @Roles(UserRole.MENTOR)
  getInterviewRubrics(@CurrentUser() user: AuthenticatedUser) {
    return this.mentorService.getInterviewRubrics(user);
  }

  @Get('goals/:goalId/mentors')
  @Roles(UserRole.TEAM)
  listForGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Param('goalId', ParseUUIDPipe) goalId: string,
  ) {
    return this.mentorService.listForGoal(user, goalId);
  }

  @Get('goals/:goalId/mentors/:mentorId')
  @Roles(UserRole.TEAM)
  getForGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Param('goalId', ParseUUIDPipe) goalId: string,
    @Param('mentorId', ParseUUIDPipe) mentorId: string,
  ) {
    return this.mentorService.getForGoal(user, goalId, mentorId);
  }
}
