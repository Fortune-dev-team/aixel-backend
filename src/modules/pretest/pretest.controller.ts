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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SaveAnswersDto } from './dto/save-answers.dto';
import {
  LatestPretestResultResponseDto,
  PretestResultResponseDto,
  PretestSessionDetailResponseDto,
  PretestSessionResponseDto,
  SavePretestAnswersResponseDto,
  StartPretestResponseDto,
} from './dto/pretest-response.dto';
import { PretestService } from './pretest.service';

@Controller('pretest')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Pretest')
@ApiBearerAuth()
export class PretestController {
  constructor(private readonly service: PretestService) {}

  @Post('sessions')
  @ApiCreatedResponse({ type: StartPretestResponseDto })
  start(@CurrentUser() user: AuthenticatedUser) {
    return this.service.startOrResume(user.id);
  }

  @Get('sessions')
  @ApiOkResponse({ type: [PretestSessionResponseDto] })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listMySessions(user.id);
  }

  @Get('sessions/:id')
  @ApiOkResponse({ type: PretestSessionDetailResponseDto })
  getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.getMySession(user.id, id);
  }

  @Put('sessions/:id/answers')
  @ApiOkResponse({ type: SavePretestAnswersResponseDto })
  saveAnswers(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveAnswersDto,
  ) {
    return this.service.saveAnswers(user.id, id, dto);
  }

  @Post('sessions/:id/submit')
  @ApiCreatedResponse({ type: PretestResultResponseDto })
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.submit(user.id, id);
  }

  @Get('results/latest')
  @ApiOkResponse({ type: LatestPretestResultResponseDto })
  latestResult(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getLatestResult(user.id);
  }
}
