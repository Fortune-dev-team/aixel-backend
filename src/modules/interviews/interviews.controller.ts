import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  ProposeAlternativeSlotDto,
  ProposeInterviewSlotsDto,
  SubmitInterviewEvaluationDto,
} from './dto/interview.dto';
import {
  InterviewDataResponseDto,
  InterviewScheduleResponseDto,
} from './dto/interview-response.dto';
import { InterviewsService } from './interviews.service';

@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('Interviews')
@ApiBearerAuth()
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post('interviews/:id/slots')
  @ApiCreatedResponse({ type: InterviewDataResponseDto })
  proposeSlots(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
    @Body() dto: ProposeInterviewSlotsDto,
  ) {
    return this.interviewsService.proposeSlots(user, interviewId, dto);
  }

  @Post('interviews/:id/slots/:slotId/select')
  @ApiCreatedResponse({ type: InterviewScheduleResponseDto })
  selectMemberSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
    @Param('slotId', ParseUUIDPipe) slotId: string,
  ) {
    return this.interviewsService.selectMemberSlot(user, interviewId, slotId);
  }

  @Post('interviews/:id/slots/alternative')
  @ApiCreatedResponse({ type: InterviewDataResponseDto })
  proposeAlternativeSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
    @Body() dto: ProposeAlternativeSlotDto,
  ) {
    return this.interviewsService.proposeAlternativeSlot(
      user,
      interviewId,
      dto,
    );
  }

  @Post('interviews/:id/slots/:slotId/approve')
  @ApiCreatedResponse({ type: InterviewScheduleResponseDto })
  approveAlternativeSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
    @Param('slotId', ParseUUIDPipe) slotId: string,
  ) {
    return this.interviewsService.approveAlternativeSlot(
      user,
      interviewId,
      slotId,
    );
  }

  @Get('interviews/:id/candidate-summary')
  @ApiOkResponse({ type: InterviewDataResponseDto })
  getCandidateSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
  ) {
    return this.interviewsService.getCandidateSummary(user, interviewId);
  }

  @Get('interviews/:id/rubric')
  @ApiOkResponse({ type: InterviewDataResponseDto })
  getInterviewRubric(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
  ) {
    return this.interviewsService.getInterviewRubric(user, interviewId);
  }

  @Post('interviews/:id/evaluation')
  @ApiCreatedResponse({ type: InterviewDataResponseDto })
  submitEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
    @Body() dto: SubmitInterviewEvaluationDto,
  ) {
    return this.interviewsService.submitEvaluation(user, interviewId, dto);
  }

  @Get('interviews/:id/evaluation')
  @ApiOkResponse({ type: InterviewDataResponseDto })
  getEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) interviewId: string,
  ) {
    return this.interviewsService.getEvaluation(user, interviewId);
  }
}
