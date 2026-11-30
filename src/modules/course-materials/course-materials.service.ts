import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Goal } from './entities/goal.entity';
import { AttributeLevel } from './entities/attribute-level.entity';
import { CourseMaterial } from './entities/course-material.entity';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { MaterialProgress } from './entities/material-progress.entity';
import { CourseMaterialSource } from './entities/course-material-source.entity';
import { randomUUID } from 'crypto';

@Injectable()
export class CourseMaterialsService {
  constructor(
    @InjectRepository(Goal)
    private readonly goalRepository: Repository<Goal>,

    @InjectRepository(AttributeLevel)
    private readonly attributeLevelRepository: Repository<AttributeLevel>,

    @InjectRepository(CourseMaterial)
    private readonly courseMaterialRepository: Repository<CourseMaterial>,

    @InjectRepository(MaterialProgress)
    private readonly materialProgressRepository: Repository<MaterialProgress>,

    @InjectRepository(CourseMaterialSource)
    private readonly courseMaterialSourceRepository: Repository<CourseMaterialSource>,

  ) {}
  // logic buat endpoint list materi pembelajaran
  async findAll(goalId: string, levelId: string, user: AuthenticatedUser) {
    const goal = await this.goalRepository.findOne({
      where: {
        id: goalId,
        userId: user.id,
      },
    });

    if (!goal) {
      throw new NotFoundException(
        `Goal with ID ${goalId} not found for the current user.`,
      );
    }

    if (!goal.attributeId) {
      throw new NotFoundException(
        `Goal with ID ${goalId} does not have an associated attribute.`,
      );
    }

    const level = await this.attributeLevelRepository.findOne({
      where: {
        id: levelId,
        attributeId: goal.attributeId,
      },
    });

    if (!level) {
      throw new NotFoundException(
        `Level with ID ${levelId} not found for the attribute associated with the goal.`,
      );
    }

    const materials = await this.courseMaterialRepository.find({
      where: {
        levelId: levelId,
        status: 'APPROVED',
      },
    });

    return materials;
  }

  // logic buat endpoint detail materi pembelajaran
  async findOne(
    goalId: string,
    levelId: string,
    materialId: string,
    user: AuthenticatedUser,
  ) {
    const goal = await this.goalRepository.findOne({
      where: {
        id: goalId,
        userId: user.id,
      },
    });

    if (!goal) {
      throw new NotFoundException(
        `Goal with ID ${goalId} not found for the current user.`,
      );
    }

    if (!goal.attributeId) {
      throw new NotFoundException(
        `Goal with ID ${goalId} does not have an associated attribute.`,
      );
    }

    const level = await this.attributeLevelRepository.findOne({
      where: {
        id: levelId,
        attributeId: goal.attributeId,
      },
    });

    if (!level) {
      throw new NotFoundException(
        `Level with ID ${levelId} not found for the attribute associated with the goal.`,
      );
    }

    const material = await this.courseMaterialRepository.findOne({
      where: {
        id: materialId,
        levelId: levelId,
        status: 'APPROVED',
      },
    });

    if (!material) {
      throw new NotFoundException(
        `Material with ID ${materialId} not found for the level associated with the goal.`,
      );
    }

    const sources = await this.courseMaterialSourceRepository.find({
      where: {
        materialId: materialId,
      },
    });

    return {
      ...material,
      sources,
    };
  }

  async approve(materialId: string, user: AuthenticatedUser) {
    const material = await this.courseMaterialRepository.findOne({
      where: { id: materialId },
    });

    if (!material) {
      throw new NotFoundException(`Material with ID ${materialId} not found.`);
    }

    if (material.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT materials can be approved');
    }

    material.status = 'APPROVED';
    material.approvedBy = user.id;
    material.approvedAt = new Date();

    return this.courseMaterialRepository.save(material);
  }

  async archive(materialId: string) {
    const material = await this.courseMaterialRepository.findOne({
      where: { id: materialId },
    });

    if (!material) {
      throw new NotFoundException(`Material with ID ${materialId} not found`);
    }

    material.status = 'ARCHIVED';

    return this.courseMaterialRepository.save(material);
  }

  async saveProgress(userId: string, goalId: string, materialId: string) {
    const existingProgress = await this.materialProgressRepository.findOne({
      where: {
        userId,
        goalId,
        materialId,
      },
    });

    if (existingProgress) {
      if (!existingProgress.completedAt) {
        existingProgress.completedAt = new Date();
      }

      return this.materialProgressRepository.save(existingProgress);
    }

    const progress = this.materialProgressRepository.create({
      id: randomUUID(),
      userId,
      goalId,
      materialId,
      completedAt: new Date(),
    });

    return this.materialProgressRepository.save(progress);
  }

  async getProgress(goalId: string, levelId: string, user: AuthenticatedUser) {
    const goal = await this.goalRepository.findOne({
      where: {
        id: goalId,
        userId: user.id,
      },
    });

    if (!goal || !goal.attributeId) {
      throw new NotFoundException('Goal not found for the current user.');
    }

    const sources = await this.courseMaterialSourceRepository.find({
      where: {
        materialId: materialId
      },
    });

    return {
      ...material,
      sources,
    }
    
    const level = await this.attributeLevelRepository.findOne({
      where: {
        id: levelId,
        attributeId: goal.attributeId,
      },
    });

    if (!level) {
      throw new NotFoundException('Level not found for this goal.');
    }

    const materials = await this.courseMaterialRepository.find({
      where: {
        levelId,
        status: 'APPROVED',
      },
    });

    const progress = await this.materialProgressRepository.find({
      where: {
        userId: user.id,
        goalId,
      },
    });

    return materials.map((material) => {
      const materialProgress = progress.find(
        (item) => item.materialId === material.id,
      );

      return {
        materialId: material.id,
        title: material.title,
        completed: !!materialProgress?.completedAt,
        completedAt: materialProgress?.completedAt ?? null,
      };
    });
  }

  async approve(materialId: string, user: AuthenticatedUser) {
    const material = await this.courseMaterialRepository.findOne({
      where: { id: materialId },
    });

    if (!material) {
      throw new NotFoundException(
        `Material with ID ${materialId} not found.`,
      );
    }

    if (material.status !== 'DRAFT') {
      throw new BadRequestException(
        'Only DRAFT materials can be approved'
      )
    }

    material.status = 'APPROVED';
    material.approvedBy = user.id;
    material.approvedAt = new Date();

    return this.courseMaterialRepository.save(material);
  }

  async archive(materialId: string) {
    const material = await this.courseMaterialRepository.findOne({
      where: { id: materialId },
    });

    if (!material) {
      throw new NotFoundException(
        `Material with ID ${materialId} not found`,
      );
    }

    material.status = 'ARCHIVED';

    return this.courseMaterialRepository.save(material);
  }

  async saveProgress(
    userId: string,
    goalId: string,
    materialId: string,
  ) {
    const existingProgress =
      await this.materialProgressRepository.findOne({
        where: {
          userId,
          goalId,
          materialId,
        },
      });

    if (existingProgress) {
      if (!existingProgress.completedAt) {
        existingProgress.completedAt = new Date();
      }

      return this.materialProgressRepository.save(existingProgress);
    }

    const progress = this.materialProgressRepository.create({
      userId,
      goalId,
      materialId,
      completedAt: new Date(),
    });

    return this.materialProgressRepository.save(progress);
  }
}

