import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { AssignMemberAttributeDto } from './dto/assign-member-attribute.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateMentorAvailabilityDto } from './dto/update-mentor-availability.dto';

// SEMENTARA: ganti ke PrismaService setelah modul Prisma disepakati dengan Dev 1
export const PRISMA_CLIENT = 'PRISMA_CLIENT';

const PROFILE_FIELDS = {
  avatar_url: true,
  job_title: true,
  division: true,
  bio: true,
  phone: true,
  timezone: true,
} as const;

@Injectable()
export class MemberAttributesService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async listForAdmin() {
    return this.prisma.memberAttributes.findMany({
      where: { user_id: { not: null }, attribute_id: { not: null } },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        user_id: true,
        attribute_id: true,
        origin: true,
        status: true,
        achieved_at: true,
        valid_from: true,
        expires_at: true,
        is_accepting_mentees: true,
        mentor_invitation_status: true,
        mentor_status_reason: true,
        Users_user_id: {
          select: { id: true, full_name: true, email: true, system_role: true },
        },
        Attributes_attribute_id: {
          select: { id: true, code: true, name: true, validity_months: true },
        },
      },
    });
  }

  async assignForAdmin(adminId: string, dto: AssignMemberAttributeDto) {
    const [user, attribute] = await Promise.all([
      this.prisma.users.findFirst({
        where: { id: dto.user_id, deleted_at: null, system_role: 'tim' },
        select: { id: true },
      }),
      this.prisma.attributes.findFirst({
        where: { id: dto.attribute_id, archived_at: null, is_active: true },
        select: { id: true, validity_months: true },
      }),
    ]);
    if (!user) throw new NotFoundException('Anggota tim tidak ditemukan');
    if (!attribute) throw new NotFoundException('Atribut aktif tidak ditemukan');

    const duplicate = await this.prisma.memberAttributes.findFirst({
      where: {
        user_id: user.id,
        attribute_id: attribute.id,
        status: 'ACTIVE',
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException('Anggota sudah memiliki atribut aktif ini');
    }

    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setMonth(expiresAt.getMonth() + (attribute.validity_months ?? 12));
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.memberAttributes.create({
        data: {
          user_id: user.id,
          attribute_id: attribute.id,
          origin: 'ADMIN_APPOINTED',
          status: 'ACTIVE',
          appointed_by_admin_id: adminId,
          appointment_reason: dto.appointment_reason,
          achieved_at: now,
          valid_from: now,
          expires_at: expiresAt,
          is_accepting_mentees: false,
          mentor_invitation_status: 'NOT_INVITED',
          mentor_status_reason: null,
        },
      });
      await tx.auditLogs.create({
        data: {
          actor_id: adminId,
          action: 'MEMBER_ATTRIBUTE_ASSIGNED',
          entity_type: 'member_attribute',
          entity_id: created.id,
          after_data: {
            member_attribute_id: created.id,
            user_id: user.id,
            attribute_id: attribute.id,
            expires_at: expiresAt.toISOString(),
          },
          reason: dto.appointment_reason ?? 'Attribute appointed by admin',
        },
      });
      return created;
    });
  }

  async updateMentorAvailability(
    adminId: string,
    memberAttributeId: string,
    dto: UpdateMentorAvailabilityDto,
  ) {
    const current = await this.prisma.memberAttributes.findUnique({
      where: { id: memberAttributeId },
      select: {
        id: true,
        user_id: true,
        is_accepting_mentees: true,
        mentor_invitation_status: true,
      },
    });
    if (!current) throw new NotFoundException('Atribut anggota tidak ditemukan');

    if (
      dto.is_accepting_mentees &&
      current.mentor_invitation_status === 'INVITED'
    ) {
      throw new ConflictException('Undangan mentor masih menunggu respons');
    }
    if (
      !dto.is_accepting_mentees &&
      !['ACCEPTED', 'INVITED'].includes(current.mentor_invitation_status)
    ) {
      throw new ConflictException('Status mentor tidak dapat dicabut');
    }

    const status = dto.is_accepting_mentees ? 'INVITED' : 'REVOKED';
    const reason = dto.reason?.trim() || null;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.memberAttributes.update({
        where: { id: memberAttributeId },
        data: {
          is_accepting_mentees: false,
          mentor_invitation_status: status,
          mentor_status_reason: reason,
        },
        select: {
          id: true,
          is_accepting_mentees: true,
          mentor_invitation_status: true,
          mentor_status_reason: true,
        },
      });
      if (dto.is_accepting_mentees && current.user_id) {
        await tx.notifications.create({
          data: {
            user_id: current.user_id,
            type: 'MENTOR_INVITATION',
            title: 'Undangan mentor',
            body: reason
              ? `Admin mengundang Anda menjadi mentor. Catatan: ${reason}`
              : 'Admin mengundang Anda menjadi mentor. Tinjau undangan pada halaman hasil.',
            data: { memberAttributeId },
          },
        });
      }
      await tx.auditLogs.create({
        data: {
          actor_id: adminId,
          action: dto.is_accepting_mentees
            ? 'MEMBER_MENTOR_INVITED'
            : 'MEMBER_MENTOR_REVOKED',
          entity_type: 'member_attribute',
          entity_id: memberAttributeId,
          before_data: {
            is_accepting_mentees: current.is_accepting_mentees,
            mentor_invitation_status: current.mentor_invitation_status,
          },
          after_data: {
            is_accepting_mentees: updated.is_accepting_mentees,
            mentor_invitation_status: updated.mentor_invitation_status,
            reason,
          },
          reason:
            reason ??
            (dto.is_accepting_mentees
              ? 'Admin mengundang pemilik atribut menjadi mentor'
              : 'Admin mencabut status mentor'),
        },
      });
      return updated;
    });
  }

  async respondToMentorInvitation(
    userId: string,
    memberAttributeId: string,
    accept: boolean,
    responseReason?: string,
  ) {
    const current = await this.prisma.memberAttributes.findUnique({
      where: { id: memberAttributeId },
      select: {
        id: true,
        user_id: true,
        status: true,
        expires_at: true,
        mentor_invitation_status: true,
        Attributes_attribute_id: {
          select: { is_active: true, archived_at: true },
        },
      },
    });
    if (!current || current.user_id !== userId) {
      throw new NotFoundException('Undangan mentor tidak ditemukan');
    }
    if (current.mentor_invitation_status !== 'INVITED') {
      throw new ConflictException('Undangan mentor tidak sedang menunggu respons');
    }
    if (accept) {
      if (
        current.status !== 'ACTIVE' ||
        (current.expires_at && current.expires_at <= new Date()) ||
        !current.Attributes_attribute_id?.is_active ||
        current.Attributes_attribute_id.archived_at
      ) {
        throw new ConflictException(
          'Atribut tidak lagi memenuhi syarat untuk menjadi mentor',
        );
      }
    }

    const status = accept ? 'ACCEPTED' : 'DECLINED';
    const reason = responseReason?.trim() || null;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.memberAttributes.update({
        where: { id: memberAttributeId },
        data: {
          is_accepting_mentees: accept,
          mentor_invitation_status: status,
          mentor_status_reason: reason,
        },
        select: {
          id: true,
          is_accepting_mentees: true,
          mentor_invitation_status: true,
          mentor_status_reason: true,
        },
      });
      await tx.auditLogs.create({
        data: {
          actor_id: userId,
          action: accept ? 'MEMBER_MENTOR_INVITATION_ACCEPTED' : 'MEMBER_MENTOR_INVITATION_DECLINED',
          entity_type: 'member_attribute',
          entity_id: memberAttributeId,
          before_data: { mentor_invitation_status: 'INVITED' },
          after_data: { mentor_invitation_status: status, reason },
          reason: reason ?? (accept ? 'Undangan mentor diterima' : 'Undangan mentor ditolak'),
        },
      });
      return updated;
    });
  }

  async getMyProfile(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        full_name: true,
        UserProfiles_user_id_item: { select: PROFILE_FIELDS },
      },
    });
    if (!user) throw new NotFoundException('User tidak ditemukan');

    const { UserProfiles_user_id_item: profile, ...base } = user;
    return {
      ...base,
      avatar_url: profile?.avatar_url ?? null,
      job_title: profile?.job_title ?? null,
      division: profile?.division ?? null,
      bio: profile?.bio ?? null,
      phone: profile?.phone ?? null,
      timezone: profile?.timezone ?? null,
    };
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const { full_name, email, ...profileDto } = dto;
    if (full_name !== undefined || email !== undefined) {
      await this.prisma.users.update({
        where: { id: userId },
        data: {
          ...(full_name !== undefined ? { full_name: full_name.trim() } : {}),
          ...(email !== undefined ? { email: email.trim().toLowerCase() } : {}),
        },
      });
    }
    await this.prisma.userProfiles.upsert({
      where: { user_id: userId },
      update: profileDto,
      create: { user_id: userId, ...profileDto },
    });
    return this.getMyProfile(userId);
  }

  async getMyAttributes(userId: string) {
    const rows = await this.prisma.memberAttributes.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        origin: true,
        status: true,
        achieved_at: true,
        valid_from: true,
        expires_at: true,
        is_accepting_mentees: true,
        mentor_invitation_status: true,
        mentor_status_reason: true,
        Attributes_attribute_id: {
          select: { id: true, code: true, name: true },
        },
      },
    });

    const now = new Date();
    return rows.map(({ Attributes_attribute_id: attribute, ...row }) => ({
      ...row,
      attribute,
      // asumsi: kedaluwarsa dihitung dari expires_at, bukan dari kolom status
      is_expired: row.expires_at ? row.expires_at < now : false,
    }));
  }

  async getMyAttributeById(userId: string, id: string, isAdmin = false) {
    const row = await this.prisma.memberAttributes.findUnique({
      where: { id },
      select: {
        id: true,
        user_id: true,
        origin: true,
        status: true,
        achieved_at: true,
        valid_from: true,
        expires_at: true,
        is_accepting_mentees: true,
        mentor_invitation_status: true,
        mentor_status_reason: true,
        Attributes_attribute_id: {
          select: { id: true, code: true, name: true, validity_months: true },
        },
      },
    });

    // 404 (bukan 403) supaya keberadaan data milik orang lain tidak bocor
    if (!row || (!isAdmin && row.user_id !== userId)) {
      throw new NotFoundException('Atribut anggota tidak ditemukan');
    }

    const { Attributes_attribute_id: attribute, ...rest } = row;
    return {
      ...rest,
      attribute,
      is_expired: rest.expires_at ? rest.expires_at < new Date() : false,
    };
  }

  async getMyHistory(userId: string) {
    const rows = await this.prisma.goalLevelProgress.findMany({
      where: { Goals_goal_id: { user_id: userId } },
      orderBy: { updated_at: 'desc' },
      select: {
        id: true,
        status: true,
        attempts_used: true,
        best_score: true,
        unlocked_at: true,
        passed_at: true,
        Goals_goal_id: {
          select: {
            id: true,
            status: true,
            started_at: true,
            completed_at: true,
            abandoned_at: true,
            Attributes_attribute_id: {
              select: { id: true, code: true, name: true },
            },
          },
        },
        AttributeLevels_level_id: {
          select: { id: true, level_number: true, title: true },
        },
      },
    });

    return rows.map(
      ({
        Goals_goal_id: goal,
        AttributeLevels_level_id: level,
        ...progress
      }) => ({
        ...progress,
        level,
        goal: goal && {
          id: goal.id,
          status: goal.status,
          started_at: goal.started_at,
          completed_at: goal.completed_at,
          abandoned_at: goal.abandoned_at,
        },
        attribute: goal?.Attributes_attribute_id ?? null,
      }),
    );
  }
}
