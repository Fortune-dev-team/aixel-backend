import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../auth/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { KnowledgeBaseService } from './knowledge-base.service';
import { SearchKnowledgeDto } from './dto/search-knowledge.dto';
import { UploadKnowledgeSourceDto } from './dto/upload-knowledge-sources.dto';
import { KNOWLEDGE_INGESTION_QUEUE } from './knowledge-ingestion.processor';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class KnowledgeBaseController {
    constructor(
        private readonly knowledgeBase: KnowledgeBaseService,
        @InjectQueue(KNOWLEDGE_INGESTION_QUEUE) private readonly ingestionQueue: Queue,
    ) {}

    @Post('admin/knowledge-sources/upload')
    @UseInterceptors(FileInterceptor('file', {
        storage: memoryStorage(),
        limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }))
    async upload(
        @UploadedFile() file: Express.Multer.File | undefined,
        @Body() dto: UploadKnowledgeSourceDto,
        @CurrentUser() user: AuthenticatedUser,
    ) {
        if (!file) throw new BadRequestException('Field "file" wajib diisi.');
        if (!dto.title?.trim()) throw new BadRequestException('Field "title" wajib diisi.');
        return this.knowledgeBase.uploadDocument({
        file, title: dto.title.trim(), attributeId: dto.attributeId, levelId: dto.levelId, userId: user.id,
        queueIngestion: (sourceId) => this.enqueueIngestion(sourceId),
        });
    }

    @Post('admin/knowledge/search')
    search(@Body() dto: SearchKnowledgeDto, @CurrentUser() user: AuthenticatedUser) {
        return this.knowledgeBase.searchAndAnswer(dto, user.id);
    }

    @Get('admin/knowledge-sources/:id/ingestion-status')
    sourceStatus(@Param('id', ParseUUIDPipe) id: string) {
        return this.knowledgeBase.getSourceStatus(id);
    }

    @Post('admin/knowledge-sources/:id/reprocess')
    reprocess(@Param('id', ParseUUIDPipe) id: string) {
        return this.knowledgeBase.requeueIngestion(id, (sourceId) => this.enqueueIngestion(sourceId));
    }

    @Post('admin/knowledge-sources/:id/verify')
    verify(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
        return this.knowledgeBase.verifySource(id, user.id);
    }

    @Get('admin/knowledge-sources/:id/chunks')
    chunks(@Param('id', ParseUUIDPipe) id: string) {
        return this.knowledgeBase.listChunks(id);
    }

    @Get('admin/ai-runs/:id')
    aiRun(@Param('id', ParseUUIDPipe) id: string) {
        return this.knowledgeBase.getAiRun(id);
    }

    private async enqueueIngestion(sourceId: string) {
        await this.ingestionQueue.add('ingest-document', { sourceId }, {
        jobId: `ingest-${sourceId}-${Date.now()}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 2_000 },
        removeOnComplete: 500,
        removeOnFail: 1_000,
        });
    }
}
