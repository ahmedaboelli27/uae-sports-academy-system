import bcrypt from 'bcrypt';
import type { Prisma, RecordStatus, UserRole } from '@prisma/client';
import type { z } from 'zod';

import { prisma } from '../../db/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  buildPaginationMeta,
  paginateSkip,
  type ListQuery,
} from '../../utils/pagination.js';
import type { createParentSchema, updateParentSchema } from './parents.validation.js';

type CreateInput = z.infer<typeof createParentSchema>;
type UpdateInput = z.infer<typeof updateParentSchema>;

const notDeleted = { deletedAt: null };

function createCode(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function normalizeStatus(status?: string | null): RecordStatus {
  const value = String(status ?? 'ACTIVE').toUpperCase();

  if (value === 'INACTIVE') return 'INACTIVE';

  return 'ACTIVE';
}

function splitFullName(fullName?: string | null) {
  const parts = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
  const firstName = parts.shift() ?? 'Parent';
  const lastName = parts.join(' ') || firstName;

  return { firstName, lastName };
}

async function resolveRole(roleCode: UserRole) {
  const role = await prisma.role.findFirst({
    where: { code: roleCode, deletedAt: null },
  });

  if (!role) {
    throw ApiError.badRequest('Parent role is not configured');
  }

  return role;
}

function buildWhere(query: ListQuery): Prisma.ParentWhereInput {
  const searchValue = query.search?.trim();

  return {
    deletedAt: null,
    ...(query.status ? { status: normalizeStatus(query.status) } : {}),
    ...(searchValue
      ? {
          OR: [
            { parentCode: { contains: searchValue, mode: 'insensitive' } },
            { city: { contains: searchValue, mode: 'insensitive' } },
            { emirate: { contains: searchValue, mode: 'insensitive' } },
            {
              user: {
                firstName: { contains: searchValue, mode: 'insensitive' },
              },
            },
            {
              user: {
                lastName: { contains: searchValue, mode: 'insensitive' },
              },
            },
            {
              user: {
                email: { contains: searchValue, mode: 'insensitive' },
              },
            },
            {
              user: {
                phone: { contains: searchValue, mode: 'insensitive' },
              },
            },
          ],
        }
      : {}),
  };
}

export async function listParents(query: ListQuery) {
  const { page, limit } = query;
  const where = buildWhere(query);

  const [items, total] = await Promise.all([
    prisma.parent.findMany({
      where,
      ...paginateSkip(page, limit),
      orderBy: { createdAt: 'desc' },
      include: {
        user: true,
        students: {
          where: notDeleted,
          include: {
            branch: true,
            program: true,
          },
        },
      },
    }),
    prisma.parent.count({ where }),
  ]);

  return { items, meta: buildPaginationMeta(page, limit, total) };
}

export async function getParentById(id: string) {
  const parent = await prisma.parent.findFirst({
    where: { id, ...notDeleted },
    include: {
      user: true,
      students: {
        where: notDeleted,
        include: {
          branch: true,
          program: true,
        },
      },
    },
  });

  if (!parent) throw ApiError.notFound('Parent not found');

  return parent;
}

export async function createParent(input: CreateInput) {
  const parentCode = input.parentCode ?? createCode('PAR');
  const emergencyContact =
    input.emergencyContact ??
    input.emergencyContactPhone ??
    input.emergencyContactName ??
    null;

  if (input.userId) {
    return prisma.parent.create({
      data: {
        id: `p-${Date.now()}`,
        parentCode,
        userId: input.userId,
        status: normalizeStatus(input.status),
        emergencyContact,
        address: input.address ?? null,
        city: input.city ?? null,
        emirate: input.emirate ?? input.city ?? null,
      },
      include: { user: true, students: true },
    });
  }

  if (!input.fullName || !input.email) {
    throw ApiError.badRequest('fullName and email are required');
  }

  const email = input.email.toLowerCase().trim();
  const phone = input.phone?.trim() || null;

  const [existingEmail, existingPhone, role] = await Promise.all([
    prisma.user.findFirst({ where: { email, deletedAt: null } }),
    phone
      ? prisma.user.findFirst({ where: { phone, deletedAt: null } })
      : Promise.resolve(null),
    resolveRole('PARENT'),
  ]);

  if (existingEmail) throw ApiError.conflict('Email already in use');
  if (existingPhone) throw ApiError.conflict('Phone already in use');

  const { firstName, lastName } = splitFullName(input.fullName);
  const passwordHash = await bcrypt.hash(createCode('TEMP'), 10);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        phone,
        roleId: role.id,
        roleCode: 'PARENT',
        locale: 'en',
        status: 'ACTIVE',
      },
    });

    return tx.parent.create({
      data: {
        id: `p-${Date.now()}`,
        parentCode,
        userId: user.id,
        status: normalizeStatus(input.status),
        emergencyContact,
        address: input.address ?? null,
        city: input.city ?? null,
        emirate: input.emirate ?? input.city ?? null,
      },
      include: {
        user: true,
        students: true,
      },
    });
  });
}

export async function updateParent(id: string, input: UpdateInput) {
  const currentParent = await getParentById(id);
  const { firstName, lastName } = splitFullName(input.fullName);

  return prisma.$transaction(async (tx) => {
    if (
      input.fullName !== undefined ||
      input.email !== undefined ||
      input.phone !== undefined
    ) {
      await tx.user.update({
        where: { id: currentParent.userId },
        data: {
          ...(input.fullName !== undefined ? { firstName, lastName } : {}),
          ...(input.email !== undefined
            ? { email: input.email.toLowerCase().trim() }
            : {}),
          ...(input.phone !== undefined ? { phone: input.phone ?? null } : {}),
        },
      });
    }

    return tx.parent.update({
      where: { id },
      data: {
        ...(input.status !== undefined
          ? { status: normalizeStatus(input.status) }
          : {}),
        ...(input.emergencyContact !== undefined
          ? { emergencyContact: input.emergencyContact }
          : {}),
        ...(input.emergencyContactPhone !== undefined
          ? { emergencyContact: input.emergencyContactPhone }
          : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.emirate !== undefined ? { emirate: input.emirate } : {}),
      },
      include: {
        user: true,
        students: {
          where: notDeleted,
          include: {
            branch: true,
            program: true,
          },
        },
      },
    });
  });
}

export async function deleteParent(id: string) {
  await getParentById(id);
  await prisma.parent.update({ where: { id }, data: { deletedAt: new Date() } });
  return { id, deleted: true };
}
