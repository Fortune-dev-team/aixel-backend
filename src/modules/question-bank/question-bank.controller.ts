import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../auth/enums/user-role.enum';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateQuestionDto } from './dto/create-question.dto';
import { GenerateQuestionDto } from './dto/generate-question.dto';
import { QuestionBankService } from './question-bank.service';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class QuestionBankController {
  constructor(private readonly questions: QuestionBankService) {}

  @Get('levels/:levelId/questions')
  @Roles(UserRole.TEAM, UserRole.ADMIN)
  list(
    @Param('levelId', ParseUUIDPipe) levelId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.questions.list(levelId, user.role === UserRole.ADMIN);
  }

  @Post('admin/question-bank')
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateQuestionDto, @CurrentUser() admin: AuthenticatedUser) {
    return this.questions.create(dto, admin.id);
  }

  @Post('admin/question-bank/generate-preview')
  @Roles(UserRole.ADMIN)
  generatePreview(@Body() dto: GenerateQuestionDto) {
    return this.questions.generatePreview(dto);
  }

  @Post('admin/question-bank/generate')
  @Roles(UserRole.ADMIN)
  generateAndSave(
    @Body() dto: GenerateQuestionDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.questions.generateAndSave(dto, admin.id);
  }

  @Patch('admin/question-bank/:id')
  @Roles(UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateQuestionDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.questions.update(id, dto, admin.id);
  }

  @Patch('admin/question-bank/:id/approve')
  @Roles(UserRole.ADMIN)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.questions.setStatus(id, 'APPROVED', admin.id);
  }

  @Patch('admin/question-bank/:id/retire')
  @Roles(UserRole.ADMIN)
  retire(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.questions.setStatus(id, 'RETIRED', admin.id);
  }
}
