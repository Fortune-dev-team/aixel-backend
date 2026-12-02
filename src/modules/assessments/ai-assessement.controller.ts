import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
    UseGuards,
} from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiOkResponse,
    ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../auth/enums/user-role.enum';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import {
    CreateConsistencyCheckDto,
    ResolveUncertainCaseDto,
} from './dto/ai-assessement.dto';
import { AiAssessmentService } from './ai-assessement.service';
import { AiMonitoringService } from '../ai-monitoring/ai-monitoring.service';
import { AssessmentAttemptService } from './assessment-attempt.service';
import { SaveAttemptAnswerDto } from './dto/assessment-attempt.dto';
import {
    AssessmentAttemptStatusResponseDto,
    AssessmentAttemptSummaryResponseDto,
    AttemptAnswerSavedResponseDto,
} from './dto/assessment-response.dto';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Assessments')
@ApiBearerAuth()
export class AiAssessmentController {
    constructor(
        private readonly assessment: AiAssessmentService,
        private readonly monitoring: AiMonitoringService,
        private readonly attempts: AssessmentAttemptService,
    ) {}

    @Post('goals/:goalId/levels/:levelId/attempts')
    @Roles(UserRole.TEAM)
    @ApiCreatedResponse({
        schema: {
            type: 'object',
            properties: {
                id: { type: 'string', format: 'uuid' },
                user_id: { type: 'string', format: 'uuid' },
                level_id: { type: 'string', format: 'uuid' },
                attempt_number: { type: 'integer' },
                status: { type: 'string' },
                started_at: { type: 'string', format: 'date-time' },
                submitted_at: {
                    type: 'string',
                    format: 'date-time',
                    nullable: true,
                },
                graded_at: {
                    type: 'string',
                    format: 'date-time',
                    nullable: true,
                },
                score_percent: { type: 'number', nullable: true },
                passed: { type: 'boolean', nullable: true },
                questions: {
                    type: 'array',
                    items: { type: 'object', additionalProperties: true },
                },
            },
        },
    })
    createAttempt(
        @Param('goalId', ParseUUIDPipe) goalId: string,
        @Param('levelId', ParseUUIDPipe) levelId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.attempts.createAttempt(goalId, levelId, user);
    }

    @Get('goals/:goalId/levels/:levelId/attempts')
    @Roles(UserRole.TEAM)
    @ApiOkResponse({ type: [AssessmentAttemptSummaryResponseDto] })
    listAttempts(
        @Param('goalId', ParseUUIDPipe) goalId: string,
        @Param('levelId', ParseUUIDPipe) levelId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.attempts.listAttempts(goalId, levelId, user);
    }

    @Get('attempts/:attemptId')
    @Roles(UserRole.TEAM)
    @ApiOkResponse({
        schema: {
            type: 'object',
            properties: {
                id: { type: 'string', format: 'uuid' },
                user_id: { type: 'string', format: 'uuid' },
                level_id: { type: 'string', format: 'uuid' },
                attempt_number: { type: 'integer' },
                status: { type: 'string' },
                started_at: { type: 'string', format: 'date-time' },
                submitted_at: {
                    type: 'string',
                    format: 'date-time',
                    nullable: true,
                },
                graded_at: {
                    type: 'string',
                    format: 'date-time',
                    nullable: true,
                },
                score_percent: { type: 'number', nullable: true },
                passed: { type: 'boolean', nullable: true },
                questions: {
                    type: 'array',
                    items: { type: 'object', additionalProperties: true },
                },
            },
        },
    })
    getAttempt(
        @Param('attemptId', ParseUUIDPipe) attemptId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.attempts.getAttempt(attemptId, user);
    }

    @Put('attempts/:attemptId/answers/:questionId')
    @Roles(UserRole.TEAM)
    @ApiOkResponse({ type: AttemptAnswerSavedResponseDto })
    saveAnswer(
        @Param('attemptId', ParseUUIDPipe) attemptId: string,
        @Param('questionId', ParseUUIDPipe) questionId: string,
        @Body() dto: SaveAttemptAnswerDto,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.attempts.saveAnswer(attemptId, questionId, dto, user);
    }

    @Post('attempts/:attemptId/submit')
    @Roles(UserRole.TEAM)
    @ApiCreatedResponse({ type: AssessmentAttemptStatusResponseDto })
    submitAttempt(
        @Param('attemptId', ParseUUIDPipe) attemptId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.attempts.submitAttempt(attemptId, user);
    }

    @Get('attempts/:attemptId/result')
    @Roles(UserRole.TEAM)
    @ApiOkResponse({
        schema: {
            type: 'object',
            properties: {
                id: { type: 'string', format: 'uuid' },
                status: { type: 'string' },
                total_score: { type: 'number', nullable: true },
                max_score: { type: 'number', nullable: true },
                score_percent: { type: 'number', nullable: true },
                passed: { type: 'boolean', nullable: true },
                feedback_summary: { type: 'string', nullable: true },
                review_recommendations: {
                    type: 'array',
                    items: { type: 'object', additionalProperties: true },
                },
                answers: {
                    type: 'array',
                    items: { type: 'object', additionalProperties: true },
                },
            },
        },
    })
    getAttemptResult(
        @Param('attemptId', ParseUUIDPipe) attemptId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.attempts.getResult(attemptId, user);
    }

    @Post('attempts/:attemptId/grade')
    @Roles(UserRole.TEAM)
    @ApiCreatedResponse({ type: AssessmentAttemptStatusResponseDto })
    enqueueGrading(
        @Param('attemptId', ParseUUIDPipe) attemptId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.assessment.enqueueAttemptGrading(attemptId, user);
    }

    @Get('attempts/:attemptId/ai-results')
    @Roles(UserRole.TEAM)
    @ApiOkResponse({
        schema: {
            type: 'object',
            properties: {
                attemptId: { type: 'string', format: 'uuid' },
                status: { type: 'string' },
                answers: {
                    type: 'array',
                    items: { type: 'object', additionalProperties: true },
                },
            },
        },
    })
    getAttemptResults(
        @Param('attemptId', ParseUUIDPipe) attemptId: string,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        return this.assessment.getAttemptResults(attemptId, user);
    }

    @Get('admin/ai-monitoring/score-distribution')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: {
            type: 'array',
            items: { type: 'object', additionalProperties: true },
        },
    })
    scoreDistribution() {
        return this.monitoring.scoreDistribution();
    }

    @Get('admin/ai-monitoring/uncertain-cases')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: {
            type: 'array',
            items: { type: 'object', additionalProperties: true },
        },
    })
    uncertainCases() {
        return this.monitoring.uncertainCases();
    }

    @Post('admin/ai-monitoring/uncertain-cases/:answerId/resolve')
    @Roles(UserRole.ADMIN)
    @ApiCreatedResponse({
        schema: { type: 'object', additionalProperties: true },
    })
    resolveUncertainCase(
        @Param('answerId', ParseUUIDPipe) answerId: string,
        @Body() dto: ResolveUncertainCaseDto,
        @CurrentUser() admin: AuthenticatedUser,
    ) {
        return this.assessment.resolveUncertainCase(answerId, dto, admin);
    }

    @Post('admin/ai-monitoring/consistency-checks')
    @Roles(UserRole.ADMIN)
    @ApiCreatedResponse({
        schema: {
            type: 'object',
            properties: {
                jobId: { type: 'string' },
                answerId: { type: 'string', format: 'uuid' },
                status: { type: 'string' },
            },
        },
    })
    createConsistencyCheck(
        @Body() dto: CreateConsistencyCheckDto,
        @CurrentUser() admin: AuthenticatedUser,
    ) {
        return this.assessment.enqueueConsistencyCheck(dto, admin);
    }

    @Get('admin/ai-monitoring/consistency-checks')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: {
            type: 'array',
            items: { type: 'object', additionalProperties: true },
        },
    })
    consistencyChecks() {
        return this.monitoring.consistencyChecks();
    }

    @Get('admin/ai-monitoring/generation-runs')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: {
            type: 'array',
            items: { type: 'object', additionalProperties: true },
        },
    })
    generationRuns() {
        return this.monitoring.generationRuns();
    }

    @Get('admin/ai-monitoring/generation-runs/:id')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: { type: 'object', additionalProperties: true },
    })
    generationRun(@Param('id', ParseUUIDPipe) id: string) {
        return this.monitoring.generationRun(id);
    }

    @Get('admin/ai-monitoring/grading-runs')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: {
            type: 'array',
            items: { type: 'object', additionalProperties: true },
        },
    })
    gradingRuns() {
        return this.monitoring.gradingRuns();
    }

    @Get('admin/ai-monitoring/grading-runs/:id')
    @Roles(UserRole.ADMIN)
    @ApiOkResponse({
        schema: { type: 'object', additionalProperties: true },
    })
    gradingRun(@Param('id', ParseUUIDPipe) id: string) {
        return this.monitoring.gradingRun(id);
    }
}
