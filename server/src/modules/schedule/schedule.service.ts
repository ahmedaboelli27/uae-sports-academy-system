import { prisma } from '../../db/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  buildPaginationMeta,
  paginateSkip,
  type ListQuery,
} from '../../utils/pagination.js';
import type { createSessionSchema, updateSessionSchema } from './schedule.validation.js';
import type { z } from 'zod';

type CreateInput = z.infer<typeof createSessionSchema>;
type UpdateInput = z.infer<typeof updateSessionSchema>;

const notDeleted = { deletedAt: null };

function getFullName(user?: { firstName?: string | null; lastName?: string | null } | null) {
  return `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim();
}

async function attachScheduleComputedFields<T extends {
  id: string;
  coachId: string;
  branchId: string;
  programId: string;
  capacity: number;
  branch?: { name?: string | null } | null;
  program?: { name?: string | null; sportType?: string | null; level?: string | null } | null;
  coach?: { user?: { firstName?: string | null; lastName?: string | null } | null } | null;
}>(session: T) {
  const studentsCount = await prisma.student.count({
    where: {
      coachId: session.coachId,
      branchId: session.branchId,
      programId: session.programId,
      deletedAt: null,
      status: 'ACTIVE',
    },
  });

  return {
    ...session,
    branchName: session.branch?.name ?? '',
    programName: session.program?.name ?? '',
    coachName: getFullName(session.coach?.user),
    studentsCount,
    capacityUsage: session.capacity
      ? Math.round((studentsCount / session.capacity) * 100)
      : 0,
    sportType: session.program?.sportType ?? 'football',
    level: session.program?.level ?? 'beginner',
  };
}

async function attachScheduleListComputedFields<T extends {
  id: string;
  coachId: string;
  branchId: string;
  programId: string;
  capacity: number;
  branch?: { name?: string | null } | null;
  program?: { name?: string | null; sportType?: string | null; level?: string | null } | null;
  coach?: { user?: { firstName?: string | null; lastName?: string | null } | null } | null;
}>(sessions: T[]) {
  return Promise.all(sessions.map(attachScheduleComputedFields));
}

export async function listSessions(query: ListQuery) {
  const { page, limit, branchId, programId, dateFrom, dateTo } = query;
  const where = {
    ...notDeleted,
    ...(branchId ? { branchId } : {}),
    ...(programId ? { programId } : {}),
    ...(dateFrom || dateTo
      ? {
          startAt: {
            ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
            ...(dateTo ? { lte: new Date(dateTo) } : {}),
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.scheduleSession.findMany({
      where,
      ...paginateSkip(page, limit),
      orderBy: { startAt: 'asc' },
      include: { branch: true, program: true, coach: { include: { user: true } }, attendanceRecords: true },
    }),
    prisma.scheduleSession.count({ where }),
  ]);

  const enrichedItems = await attachScheduleListComputedFields(items);

  return { items: enrichedItems, meta: buildPaginationMeta(page, limit, total) };
}

export async function getSessionById(id: string) {
  const session = await prisma.scheduleSession.findFirst({
    where: { id, ...notDeleted },
    include: { branch: true, program: true, coach: { include: { user: true } }, attendanceRecords: true },
  });
  if (!session) throw ApiError.notFound('Schedule session not found');
  return attachScheduleComputedFields(session);
}

export async function createSession(input: CreateInput) {
  const session = await prisma.scheduleSession.create({
    data: {
      id: `ts-${Date.now()}`,
      ...input,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
    },
    include: { branch: true, program: true, coach: { include: { user: true } }, attendanceRecords: true },
  });

  return attachScheduleComputedFields(session);
}

export async function updateSession(id: string, input: UpdateInput) {
  await getSessionById(id);
  const session = await prisma.scheduleSession.update({
    where: { id },
    data: {
      ...input,
      ...(input.startAt ? { startAt: new Date(input.startAt) } : {}),
      ...(input.endAt ? { endAt: new Date(input.endAt) } : {}),
    },
    include: { branch: true, program: true, coach: { include: { user: true } }, attendanceRecords: true },
  });

  return attachScheduleComputedFields(session);
}

export async function deleteSession(id: string) {
  await getSessionById(id);
  await prisma.scheduleSession.update({ where: { id }, data: { deletedAt: new Date() } });
  return { id, deleted: true };
}
