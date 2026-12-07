import {
  Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post,
  Put, Query, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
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
    @ApiBody({
        schema: {
            example: {
                attributeId: '4a598ee8-f3f0-4dd7-8fa4-b00f14d6ce48',
                levelId: 'e0f9163b-84d0-44ab-bef8-f5d21109788e',
                name: 'Rubrik Wawancara Komunikasi',
                rubricType: 'GENERAL',
                criteria: [
                    {
                        name: 'Kejelasan komunikasi',
                        description: 'Menyampaikan gagasan secara runtut dan mudah dipahami.',
                        weight: 0.25,
                        descriptors: [
                            { score: 1, label: 'Perlu bimbingan', descriptor: 'Penyampaian sulit dipahami dan tidak runtut.' },
                            { score: 2, label: 'Berkembang', descriptor: 'Gagasan cukup dipahami, tetapi masih kurang runtut.' },
                            { score: 3, label: 'Cakap', descriptor: 'Gagasan disampaikan dengan jelas dan runtut.' },
                            { score: 4, label: 'Unggul', descriptor: 'Gagasan sangat jelas, runtut, dan disesuaikan dengan pendengar.' },
                        ],
                    },
                    {
                        name: 'Mendengarkan aktif',
                        description: 'Memahami lawan bicara dan menanggapi secara relevan.',
                        weight: 0.25,
                        descriptors: [
                            { score: 1, label: 'Perlu bimbingan', descriptor: 'Sering tidak menanggapi inti pembicaraan.' },
                            { score: 2, label: 'Berkembang', descriptor: 'Menanggapi sebagian isi pembicaraan dengan arahan.' },
                            { score: 3, label: 'Cakap', descriptor: 'Menanggapi isi pembicaraan secara relevan.' },
                            { score: 4, label: 'Unggul', descriptor: 'Merangkum dan menanggapi inti pembicaraan dengan empati.' },
                        ],
                    },
                    {
                        name: 'Empati',
                        description: 'Mempertimbangkan perspektif dan kebutuhan orang lain.',
                        weight: 0.25,
                        descriptors: [
                            { score: 1, label: 'Perlu bimbingan', descriptor: 'Belum menunjukkan upaya memahami perspektif orang lain.' },
                            { score: 2, label: 'Berkembang', descriptor: 'Mulai mempertimbangkan perspektif orang lain.' },
                            { score: 3, label: 'Cakap', descriptor: 'Menunjukkan pemahaman terhadap perspektif orang lain.' },
                            { score: 4, label: 'Unggul', descriptor: 'Menyesuaikan komunikasi dengan perspektif dan kebutuhan orang lain.' },
                        ],
                    },
                    {
                        name: 'Tindak lanjut',
                        description: 'Mengubah komunikasi menjadi langkah atau kesepakatan yang jelas.',
                        weight: 0.25,
                        descriptors: [
                            { score: 1, label: 'Perlu bimbingan', descriptor: 'Tidak merumuskan langkah tindak lanjut.' },
                            { score: 2, label: 'Berkembang', descriptor: 'Menyebutkan tindak lanjut, tetapi belum spesifik.' },
                            { score: 3, label: 'Cakap', descriptor: 'Menetapkan tindak lanjut yang jelas dan relevan.' },
                            { score: 4, label: 'Unggul', descriptor: 'Menyepakati tindak lanjut terukur beserta pihak dan waktunya.' },
                        ],
                    },
                ],
            },
        },
    })
    @ApiOperation({ summary: 'Generate a RAG-grounded rubric draft from frontend rubric criteria' })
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
