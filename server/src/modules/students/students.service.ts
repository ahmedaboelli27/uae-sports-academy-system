import type { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  buildPaginationMeta,
  buildSearchFilter,
  paginateSkip,
  type ListQuery,
} from '../../utils/pagination.js';
import type { createStudentSchema, updateStudentSchema } from './students.validation.js';

type CreateInput = z.infer<typeof createStudentSchema>;
type UpdateInput = z.infer<typeof updateStudentSchema>;

function notDeleted() {
  return { deletedAt: null };
}

export async function listStudents(query: ListQuery) {
  const { page, limit, search, status, branchId, programId } = query;
  const where = {
    ...notDeleted(),
    ...(status ? { status: status as never } : {}),
    ...(branchId ? { branchId } : {}),
    ...(programId ? { programId } : {}),
    ...buildSearchFilter(search, ['firstName', 'lastName', 'studentCode']),
  };

  const [items, total] = await Promise.all([
    prisma.student.findMany({
      where,
      ...paginateSkip(page, limit),
      orderBy: { createdAt: 'desc' },
      include: { parent: { include: { user: true } }, branch: true, program: true, coach: { include: { user: true } } },
    }),
    prisma.student.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getStudentById(id: string) {
  const student = await prisma.student.findFirst({
    where: { id, ...notDeleted() },
    include: { parent: { include: { user: true } }, branch: true, program: true, coach: { include: { user: true } } },
  });

  if (!student) throw ApiError.notFound('Student not found');
  return student;
}

export async function createStudent(input: CreateInput) {
  const code =
    input.studentCode ??
    `STU-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  return prisma.student.create({
    data: {
      studentCode: code,
      parentId: input.parentId,
      branchId: input.branchId ?? null,
      programId: input.programId ?? null,
      coachId: input.coachId ?? null,
      skillLevel: input.skillLevel ?? 'beginner',
      firstName: input.firstName,
      lastName: input.lastName,
      dateOfBirth: new Date(input.dateOfBirth),
      gender: input.gender ?? null,
      status: input.status,
      medicalNotes: input.medicalNotes ?? null,
    },
    include: { parent: { include: { user: true } }, branch: true, program: true, coach: { include: { user: true } } },
  });
}

export async function updateStudent(id: string, input: UpdateInput) {
  const currentStudent = await getStudentById(id);

  return prisma.$transaction(async (tx) => {
    const targetParentId = input.parentId ?? currentStudent.parentId;

    const parent = targetParentId
      ? await tx.parent.findFirst({
        where: { id: targetParentId, deletedAt: null },
        include: { user: true },
      })
      : null;

    if (parent?.userId) {
      const parentName = 'parentName' in input ? String(input.parentName ?? '').trim() : '';
      const nameParts = parentName.split(/\s+/).filter(Boolean);
      const firstName = nameParts.shift();
      const lastName = nameParts.join(' ');

      await tx.user.update({
        where: { id: parent.userId },
        data: {
          ...(firstName ? { firstName } : {}),
          ...(lastName ? { lastName } : {}),
          ...('parentPhone' in input && input.parentPhone !== undefined
            ? { phone: input.parentPhone || null }
            : {}),
          ...('parentEmail' in input && input.parentEmail !== undefined
            ? { email: String(input.parentEmail).toLowerCase() }
            : {}),
        },
      });
    }

    return tx.student.update({
      where: { id },
      data: {
        ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
        ...(input.branchId !== undefined ? { branchId: input.branchId } : {}),
        ...(input.programId !== undefined ? { programId: input.programId } : {}),
        ...(input.coachId !== undefined ? { coachId: input.coachId || null } : {}),
        ...(input.skillLevel !== undefined ? { skillLevel: input.skillLevel || 'beginner' } : {}),
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.dateOfBirth !== undefined
          ? { dateOfBirth: new Date(input.dateOfBirth) }
          : {}),
        ...(input.gender !== undefined ? { gender: input.gender } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.medicalNotes !== undefined ? { medicalNotes: input.medicalNotes } : {}),
      },
      include: { parent: { include: { user: true } }, branch: true, program: true, coach: { include: { user: true } } },
    });
  });
}

export async function getStudentsByCoachUserId(userId: string) {
  const coach = await prisma.coach.findFirst({
    where: {
      userId,
      deletedAt: null,
    },
  });

  if (!coach) {
    throw ApiError.notFound('Coach not found');
  }

  return prisma.student.findMany({
    where: {
      coachId: coach.id,
      deletedAt: null,
    },
    include: {
      parent: {
        include: {
          user: true,
        },
      },
      branch: true,
      program: true,
      coach: {
        include: {
          user: true,
        },
      },
    },
    orderBy: {
      firstName: 'asc',
    },
  });
}

export async function deleteStudent(id: string) {
  await getStudentById(id);

  await prisma.student.update({
    where: { id },
    data: {
      status: 'INACTIVE',
      deletedAt: null,
    },
  });

  return { id, deleted: false, status: 'inactive' };
}
