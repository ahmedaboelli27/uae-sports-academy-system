import { prisma } from '../../db/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  buildPaginationMeta,
  buildSearchFilter,
  paginateSkip,
  type ListQuery,
} from '../../utils/pagination.js';
import type { createCoachSchema, updateCoachSchema } from './coaches.validation.js';
import type { z } from 'zod';

type CreateInput = z.infer<typeof createCoachSchema>;
type UpdateInput = z.infer<typeof updateCoachSchema>;

const notDeleted = { deletedAt: null };

export async function listCoaches(query: ListQuery) {
  const { page, limit, search, status, branchId, programId } = query;
  const where = {
    ...notDeleted,
    ...(status ? { status: status as never } : {}),
    ...(branchId
      ? { branchAssignments: { some: { branchId } } }
      : {}),
    ...(programId
      ? { programAssignments: { some: { programId } } }
      : {}),
    ...buildSearchFilter(search, ['coachCode', 'licenseNumber']),
  };

  const [items, total] = await Promise.all([
    prisma.coach.findMany({
      where,
      ...paginateSkip(page, limit),
      orderBy: { createdAt: 'desc' },
      include: {
        user: true,
        branchAssignments: { include: { branch: true } },
        programAssignments: { include: { program: true } },
      },
    }),
    prisma.coach.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getCoachById(id: string) {
  const coach = await prisma.coach.findFirst({
    where: { id, ...notDeleted },
    include: {
      user: true,
      branchAssignments: { include: { branch: true } },
      programAssignments: { include: { program: true } },
    },
  });
  if (!coach) throw ApiError.notFound('Coach not found');
  return coach;
}

export async function createCoach(input: CreateInput) {
  const code = input.coachCode ?? `COA-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const id = `c-${Date.now()}`;

  return prisma.coach.create({
    data: {
      id,
      coachCode: code,
      userId: input.userId,
      status: input.status,
      bio: input.bio ?? null,
      specialties: input.specialties,
      licenseNumber: input.licenseNumber ?? null,
      branchAssignments: input.branchIds?.length
        ? { create: input.branchIds.map((branchId) => ({ branchId })) }
        : undefined,
      programAssignments: input.programIds?.length
        ? { create: input.programIds.map((programId) => ({ programId })) }
        : undefined,
    },
    include: { user: true, branchAssignments: true, programAssignments: true },
  });
}

export async function updateCoach(id: string, input: UpdateInput) {
  const currentCoach = await getCoachById(id);
  const { branchIds, programIds, fullName, phone, email, avatarUrl, ...data } = input as UpdateInput & {
    fullName?: string;
    phone?: string | null;
    email?: string;
    avatarUrl?: string | null;
  };

  return prisma.$transaction(async (tx) => {
    if (fullName !== undefined || phone !== undefined || email !== undefined || avatarUrl !== undefined) {
      const nameParts = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
      const firstName = nameParts.shift();
      const lastName = nameParts.join(' ');

      await tx.user.update({
        where: { id: currentCoach.userId },
        data: {
          ...(firstName ? { firstName } : {}),
          ...(lastName ? { lastName } : {}),
          ...(phone !== undefined ? { phone: phone || null } : {}),
          ...(email !== undefined ? { email: email.toLowerCase() } : {}),
          ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
        },
      });
    }

    if (branchIds) {
      await tx.coachBranch.deleteMany({ where: { coachId: id } });
      if (branchIds.length) {
        await tx.coachBranch.createMany({
          data: branchIds.map((branchId) => ({ coachId: id, branchId })),
        });
      }
    }

    if (programIds) {
      await tx.coachProgram.deleteMany({ where: { coachId: id } });
      if (programIds.length) {
        await tx.coachProgram.createMany({
          data: programIds.map((programId) => ({ coachId: id, programId })),
        });
      }
    }

    return tx.coach.update({
      where: { id },
      data: {
        ...(data.coachCode !== undefined ? { coachCode: data.coachCode } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.bio !== undefined ? { bio: data.bio ?? null } : {}),
        ...(data.specialties !== undefined ? { specialties: data.specialties } : {}),
        ...(data.licenseNumber !== undefined
          ? { licenseNumber: data.licenseNumber ?? null }
          : {}),
        ...(data.nationality !== undefined ? { nationality: data.nationality ?? null } : {}),
        ...(data.dateOfBirth !== undefined
          ? { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }
          : {}),
        ...(data.availabilityStatus !== undefined ? { availabilityStatus: data.availabilityStatus ?? 'available' } : {}),
        ...(data.gender !== undefined ? { gender: data.gender ?? 'male' } : {}),
        ...(data.skillLevel !== undefined ? { skillLevel: data.skillLevel ?? 'mid_level' } : {}),
        ...(data.employmentType !== undefined ? { employmentType: data.employmentType ?? 'full_time' } : {}),
        ...(data.address !== undefined ? { address: data.address ?? null } : {}),
        ...(data.emergencyContactName !== undefined ? { emergencyContactName: data.emergencyContactName ?? null } : {}),
        ...(data.emergencyContactPhone !== undefined ? { emergencyContactPhone: data.emergencyContactPhone ?? null } : {}),
        ...(data.languages !== undefined ? { languages: data.languages ?? [] } : {}),
        ...(data.notes !== undefined ? { notes: data.notes ?? null } : {}),
        ...(data.dateOfBirth !== undefined
          ? { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }
          : {}),
        ...(data.experienceYears !== undefined
          ? { experienceYears: data.experienceYears ?? 0 }
          : {}),
      },
      include: {
        user: true,
        branchAssignments: { include: { branch: true } },
        programAssignments: { include: { program: true } },
      },
    });
  });
}

export async function deleteCoach(id: string) {
  await getCoachById(id);
  await prisma.coach.update({ where: { id }, data: { deletedAt: new Date() } });
  return { id, deleted: true };
}
