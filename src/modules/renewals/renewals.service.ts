import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

import { AddRenewalEvidenceDto } from './dto/add-renewal-evidence.dto';
import { CreateRenewalDto } from './dto/create-renewal.dto';
import { ReviewRenewalDto } from './dto/review-renewal.dto';

export const PRISMA_CLIENT = 'PRISMA_CLIENT';

@Injectable()
export class RenewalsService {
  constructor(
    @Inject(PRISMA_CLIENT)
    private readonly prisma: PrismaClient,
  ) {}

  /**
   * MEMBER:
   * Membuat pengajuan renewal.
   */
  async create(userId: string, dto: CreateRenewalDto) {
    if (!dto.member_attribute_id) {
      throw new BadRequestException('member_attribute_id wajib diisi agar renewal terikat ke atribut yang benar');
    }
    return this.createForMemberAttribute(userId, dto.member_attribute_id!, dto);
  }

  async createForMemberAttribute(
    userId: string,
    memberAttributeId: string,
    dto: CreateRenewalDto,
  ) {
    const memberAttribute = await this.prisma.memberAttributes.findFirst({
      where: { id: memberAttributeId, user_id: userId },
      select: {
        id: true,
        user_id: true,
        attribute_id: true,
        expires_at: true,
      },
    });
    if (!memberAttribute) {
      throw new ForbiddenException(
        'Member attribute tidak ditemukan atau bukan milik pengguna',
      );
    }
    if (!memberAttribute.attribute_id) {
      throw new BadRequestException('Member attribute belum memiliki attribute');
    }
    const existing = await this.prisma.attributeRefreshRequests.findFirst({
      where: { member_attribute_id: memberAttributeId, status: 'SUBMITTED' },
    });
    if (existing) {
      throw new BadRequestException('Masih ada pengajuan renewal yang menunggu review');
    }
    try {
      const renewal = await this.prisma.attributeRefreshRequests.create({
        data: {
          member_attribute_id: memberAttribute.id,
          user_id: userId,
          status: 'SUBMITTED',
          project_name: dto.project_name,
          project_description: dto.project_description,
          role_in_project: dto.role_in_project,
          project_period: dto.project_period,
          previous_expires_at: memberAttribute.expires_at,
          submitted_at: new Date(),
        },
      });
      return { message: 'Pengajuan renewal berhasil dibuat', data: renewal };
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Masih ada pengajuan renewal yang menunggu review');
      }
      throw error;
    }
  }

  async findRequestsForMemberAttribute(
    userId: string,
    memberAttributeId: string,
    isAdmin: boolean,
  ) {
    const memberAttribute = await this.prisma.memberAttributes.findUnique({
      where: { id: memberAttributeId },
      select: { id: true, user_id: true },
    });
    if (!memberAttribute) {
      throw new NotFoundException('Member attribute tidak ditemukan');
    }
    if (!isAdmin && memberAttribute.user_id !== userId) {
      throw new ForbiddenException(
        'Anda tidak memiliki akses terhadap member attribute ini',
      );
    }
    const data = await this.prisma.attributeRefreshRequests.findMany({
      where: { member_attribute_id: memberAttributeId },
      orderBy: { submitted_at: 'desc' },
      include: {
        AttributeRefreshEvidences_refresh_request_id_items: true,
      },
    });
    return { total: data.length, data };
  }

  /**
   * MEMBER:
   * Mendapatkan daftar renewal milik user.
   */
  async findMine(userId: string) {
    const renewals = await this.prisma.attributeRefreshRequests.findMany({
      where: {
        user_id: userId,
      },
      orderBy: {
        submitted_at: 'desc',
      },
      select: {
        id: true,
        member_attribute_id: true,
        status: true,
        project_name: true,
        project_description: true,
        role_in_project: true,
        project_period: true,
        previous_expires_at: true,
        new_expires_at: true,
        reviewed_by: true,
        review_notes: true,
        submitted_at: true,
        reviewed_at: true,
        AttributeRefreshEvidences_refresh_request_id_items: {
          select: {
            id: true,
            evidence_type: true,
            url: true,
            file_key: true,
            file_name: true,
            file_mime: true,
            file_size: true,
          },
        },
      },
    });

    return {
      total: renewals.length,
      data: renewals,
    };
  }

  /**
   * MEMBER:
   * Mendapatkan detail renewal milik user.
   */
  async findMineById(userId: string, renewalId: string) {
    const renewal = await this.prisma.attributeRefreshRequests.findUnique({
      where: {
        id: renewalId,
      },
      select: {
        id: true,
        member_attribute_id: true,
        user_id: true,
        status: true,
        project_name: true,
        project_description: true,
        role_in_project: true,
        project_period: true,
        previous_expires_at: true,
        new_expires_at: true,
        reviewed_by: true,
        review_notes: true,
        submitted_at: true,
        reviewed_at: true,
        AttributeRefreshEvidences_refresh_request_id_items: {
          select: {
            id: true,
            evidence_type: true,
            url: true,
            file_key: true,
            file_name: true,
            file_mime: true,
            file_size: true,
          },
        },
      },
    });

    if (!renewal) {
      throw new NotFoundException(
        `Renewal dengan ID "${renewalId}" tidak ditemukan`,
      );
    }

    if (renewal.user_id !== userId) {
      throw new ForbiddenException(
        'Anda tidak memiliki akses terhadap renewal ini',
      );
    }

    return renewal;
  }

  /**
   * MEMBER:
   * Menambahkan metadata evidence.
   */
  async addEvidence(
    userId: string,
    renewalId: string,
    dto: AddRenewalEvidenceDto,
  ) {
    const renewal = await this.findMineById(userId, renewalId);
    if (renewal.status !== 'SUBMITTED') {
      throw new BadRequestException('Evidence hanya dapat ditambahkan selama renewal berstatus SUBMITTED');
    }

    if (!dto.url && !dto.file_key && !dto.file_name) {
      throw new BadRequestException(
        'Evidence harus memiliki url atau metadata file',
      );
    }

    const evidence = await this.prisma.attributeRefreshEvidences.create({
      data: {
        refresh_request_id: renewalId,
        evidence_type: dto.evidence_type ?? 'PROJECT_EVIDENCE',
        url: dto.url,
        file_key: dto.file_key,
        file_name: dto.file_name,
        file_mime: dto.file_mime,
        file_size: dto.file_size,
      },
    });

    return {
      message: 'Evidence renewal berhasil ditambahkan',
      data: evidence,
    };
  }

  /**
   * ADMIN:
   * Mendapatkan seluruh renewal.
   */
  async findAllForAdmin() {
    const renewals = await this.prisma.attributeRefreshRequests.findMany({
      orderBy: {
        submitted_at: 'desc',
      },
      select: {
        id: true,
        member_attribute_id: true,
        user_id: true,
        status: true,
        project_name: true,
        project_description: true,
        role_in_project: true,
        project_period: true,
        previous_expires_at: true,
        new_expires_at: true,
        reviewed_by: true,
        review_notes: true,
        submitted_at: true,
        reviewed_at: true,
        Users_user_id: {
          select: {
            id: true,
            full_name: true,
            email: true,
          },
        },
        MemberAttributes_member_attribute_id: {
          select: {
            id: true,
            attribute_id: true,
            status: true,
            expires_at: true,
            Attributes_attribute_id: {
              select: {
                id: true,
                code: true,
                name: true,
                validity_months: true,
              },
            },
          },
        },
        AttributeRefreshEvidences_refresh_request_id_items: {
          select: {
            id: true,
            evidence_type: true,
            url: true,
            file_key: true,
            file_name: true,
            file_mime: true,
            file_size: true,
          },
        },
      },
    });

    return {
      total: renewals.length,
      data: renewals,
    };
  }

  /**
   * ADMIN:
   * Detail renewal.
   */
  async findOneForAdmin(renewalId: string) {
    const renewal = await this.prisma.attributeRefreshRequests.findUnique({
      where: {
        id: renewalId,
      },
      select: {
        id: true,
        member_attribute_id: true,
        user_id: true,
        status: true,
        project_name: true,
        project_description: true,
        role_in_project: true,
        project_period: true,
        previous_expires_at: true,
        new_expires_at: true,
        reviewed_by: true,
        review_notes: true,
        submitted_at: true,
        reviewed_at: true,
        Users_user_id: {
          select: {
            id: true,
            full_name: true,
            email: true,
          },
        },
        MemberAttributes_member_attribute_id: {
          select: {
            id: true,
            attribute_id: true,
            status: true,
            valid_from: true,
            expires_at: true,
            Attributes_attribute_id: {
              select: {
                id: true,
                code: true,
                name: true,
                validity_months: true,
              },
            },
          },
        },
        AttributeRefreshEvidences_refresh_request_id_items: {
          select: {
            id: true,
            evidence_type: true,
            url: true,
            file_key: true,
            file_name: true,
            file_mime: true,
            file_size: true,
          },
        },
      },
    });

    if (!renewal) {
      throw new NotFoundException(
        `Renewal dengan ID "${renewalId}" tidak ditemukan`,
      );
    }

    return renewal;
  }

  /**
   * ADMIN:
   * Review renewal.
   */
  async review(adminId: string, renewalId: string, dto: ReviewRenewalDto) {
    const renewal = await this.prisma.attributeRefreshRequests.findUnique({
      where: {
        id: renewalId,
      },
      select: {
        id: true,
        member_attribute_id: true,
        user_id: true,
        status: true,
        previous_expires_at: true,
        MemberAttributes_member_attribute_id: {
          select: {
            id: true,
            expires_at: true,
            attribute_id: true,
          },
        },
      },
    });

    if (!renewal) {
      throw new NotFoundException(
        `Renewal dengan ID "${renewalId}" tidak ditemukan`,
      );
    }

    if (renewal.status !== 'SUBMITTED') {
      throw new BadRequestException(
        'Hanya renewal berstatus SUBMITTED yang dapat direview',
      );
    }

    if (dto.decision === 'APPROVED' && !dto.new_expires_at) {
      throw new BadRequestException(
        'new_expires_at wajib diisi jika renewal disetujui',
      );
    }

    if (dto.decision === 'APPROVED' && !renewal.member_attribute_id) {
      throw new BadRequestException('Renewal tidak memiliki member attribute');
    }

    const newExpiresAt = dto.new_expires_at
      ? new Date(dto.new_expires_at)
      : null;

    if (newExpiresAt && Number.isNaN(newExpiresAt.getTime())) {
      throw new BadRequestException('new_expires_at tidak valid');
    }
    if (
      dto.decision === 'APPROVED' &&
      renewal.previous_expires_at &&
      newExpiresAt &&
      newExpiresAt <= renewal.previous_expires_at
    ) {
      throw new BadRequestException('Tanggal kedaluwarsa baru harus lebih besar dari tanggal sebelumnya');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedCount = await tx.attributeRefreshRequests.updateMany({
        where: { id: renewalId, status: 'SUBMITTED' },
        data: {
          status: dto.decision,
          new_expires_at: newExpiresAt,
          reviewed_by: adminId,
          review_notes: dto.review_notes,
          reviewed_at: new Date(),
        },
      });
      if (updatedCount.count !== 1) {
        throw new ConflictException('Renewal sudah diproses oleh admin lain');
      }
      const updatedRenewal = await tx.attributeRefreshRequests.findUniqueOrThrow({
        where: { id: renewalId },
      });

      if (dto.decision === 'APPROVED' && renewal.member_attribute_id) {
        const evidenceCount = await tx.attributeRefreshEvidences.count({
          where: { refresh_request_id: renewalId },
        });
        if (evidenceCount === 0) {
          throw new BadRequestException('Renewal tidak dapat disetujui tanpa evidence');
        }
        await tx.memberAttributes.update({
          where: {
            id: renewal.member_attribute_id,
          },
          data: {
            expires_at: newExpiresAt,
          },
        });
      }

      await tx.auditLogs.create({
        data: {
          actor_id: adminId,
          action: 'RENEWAL_REVIEWED',
          entity_type: 'attribute_refresh_requests',
          entity_id: renewalId,
          before_data: { status: 'SUBMITTED' },
          after_data: { status: dto.decision, new_expires_at: newExpiresAt?.toISOString() ?? null },
          reason: dto.review_notes,
        },
      });

      if (renewal.user_id) {
        await tx.notifications.create({
          data: {
            user_id: renewal.user_id,
            type: 'RENEWAL_REVIEW',
            title: dto.decision === 'APPROVED' ? 'Renewal disetujui' : 'Renewal ditolak',
            body: dto.decision === 'APPROVED'
              ? 'Pengajuan perpanjangan atribut Anda telah disetujui.'
              : 'Pengajuan perpanjangan atribut Anda ditolak. Periksa catatan review.',
            data: { renewalId, decision: dto.decision },
          },
        });
      }

      return updatedRenewal;
    });

    return {
      message:
        dto.decision === 'APPROVED'
          ? 'Renewal berhasil disetujui'
          : 'Renewal berhasil ditolak',
      data: result,
    };
  }
}
