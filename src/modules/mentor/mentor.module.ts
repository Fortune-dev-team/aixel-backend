import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TypeOrmModule } from '@nestjs/typeorm'

import { AuthModule } from '../auth/auth.module';
import { MentorController } from './mentor.controller';
import { MentorService } from './mentor.service';
import { MentorRequest } from './entities/mentor-request.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([MentorRequest]),
    AuthModule,
  ],
  imports: [TypeOrmModule.forFeature([MentorRequest])],
  imports: [AuthModule],
  controllers: [MentorController],
  providers: [MentorService],
  exports: [MentorService],
})
export class MentorModule {}