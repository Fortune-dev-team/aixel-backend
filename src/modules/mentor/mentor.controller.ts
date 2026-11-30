
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { MentorService } from './mentor.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@Controller('mentor')
@UseGuards(JwtAuthGuard)
export class MentorController {
  constructor(
    private readonly mentorService: MentorService,
  ) {}

  @Get('mentees/:id')
  getMenteeSummary(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mentorService.getMenteeSummary(id, user);
  }
}
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@Controller()
@UseGuards(JwtAuthGuard)
export class MentorController {
  constructor(
    private readonly mentorService: MentorService,
  ) {}

  @Get('mentor/mentees/:id')
  getMenteeSummary(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mentorService.getMenteeSummary(id, user);
  }

  @Get('goals/:goalId/mentors')
  listForGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Param('goalId', ParseUUIDPipe) goalId: string,
  ) {
    return this.mentorService.listForGoal(user, goalId);
  }

  @Get('goals/:goalId/mentors/:mentorId')
  getForGoal(
    @CurrentUser() user: AuthenticatedUser,
    @Param('goalId', ParseUUIDPipe) goalId: string,
    @Param('mentorId', ParseUUIDPipe) mentorId: string,
  ) {
    return this.mentorService.getForGoal(user, goalId, mentorId);
  }
}
