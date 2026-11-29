import {
  Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post,
  Put, Query, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../auth/enums/user-role.enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { AiGenerationService } from './ai-generation.service';
import { GenerateMaterialDto } from './dto/generate-material.dto';
import { GenerateRubricDto } from './dto/generate-rubric.dto';

@ApiTags('Admin AI Generation')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AiGenerationController {
    constructor(private readonly service: AiGenerationService) {}

    @Post('levels/:levelId/materials/generate')
    @ApiOperation({ summary: 'Generate a RAG-grounded course material draft' })
    generateMaterial(
        @Param('levelId', ParseUUIDPipe) levelId: string,
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: GenerateMaterialDto,
    ) { return this.service.enqueueMaterial(levelId, user.id, dto); }

    @Get('course-materials')
    listMaterials(@Query() query: any) { return this.service.listMaterials(query); }

    @Patch('course-materials/:id')
    updateMaterial(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
        return this.service.updateMaterial(id, user.id, dto);
    }

    @Post('course-materials/:id/approve')
    approveMaterial(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
        return this.service.approveMaterial(id, user.id);
    }

    @Post('course-materials/:id/archive')
    archiveMaterial(@Param('id', ParseUUIDPipe) id: string) { return this.service.archiveMaterial(id); }

    @Get('rubrics')
    listRubrics(@Query() query: any) { return this.service.listRubrics(query); }

    @Post('rubrics')
    createRubric(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
        return this.service.createRubric(user.id, dto);
    }

    @Get('rubrics/:id')
    getRubric(@Param('id', ParseUUIDPipe) id: string) { return this.service.getRubric(id); }

    @Put('rubrics/:id')
    updateRubric(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
        return this.service.updateRubric(id, dto);
    }

    @Post('rubrics/generate-draft')
    generateRubric(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateRubricDto) {
        return this.service.enqueueRubric(user.id, dto);
    }

    @Post('rubrics/:id/approve')
    approveRubric(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
        return this.service.approveRubric(id, user.id);
    }

    @Post('rubrics/:id/new-version')
    newRubricVersion(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
        return this.service.newRubricVersion(id, user.id);
    }

    @Post('rubrics/:id/archive')
    archiveRubric(@Param('id', ParseUUIDPipe) id: string) { return this.service.archiveRubric(id); }

    @Get('ai-generation-runs/:id')
    getGenerationRun(@Param('id', ParseUUIDPipe) id: string) { return this.service.getRun(id); }
}
