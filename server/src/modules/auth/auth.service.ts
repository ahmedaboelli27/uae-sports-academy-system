import type { RecordStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { z } from 'zod';

import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { ApiError } from '../../utils/ApiError.js';
import type { loginSchema, registerSchema } from './auth.validation.js';

type LoginInput = z.infer<typeof loginSchema>;
type RegisterInput = z.infer<typeof registerSchema>;

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findFirst({
    where: {
      email: input.email.toLowerCase(),
      deletedAt: null,
    },
    include: { role: true, coach: true, parent: true },
  });

  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);

  if (!valid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isPendingCoach =
    user.roleCode === 'COACH' && user.status === 'TRIAL';

  if (user.status !== 'ACTIVE' && !isPendingCoach) {
    throw ApiError.unauthorized('This account is not active yet');
  }

  const token = jwt.sign(
    { userId: user.id, role: user.roleCode },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] },
  );

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: isPendingCoach ? 'guest' : user.roleCode.toLowerCase(),
      status: user.status,
      locale: user.locale,
    },
  };
}

async function resolveRole(roleCode: UserRole) {
  const role = await prisma.role.findFirst({
    where: { code: roleCode, deletedAt: null },
  });

  if (!role) {
    throw ApiError.badRequest('Invalid role');
  }

  return role;
}

function createCode(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export async function registerUser(
  input: RegisterInput,
  mode: 'general' | 'parent' | 'coach-request' = 'general',
) {
  let roleCode: UserRole;

  if (mode === 'parent') {
    roleCode = 'PARENT';
  } else if (mode === 'coach-request') {
    roleCode = 'COACH';
  } else if (input.role) {
    roleCode = input.role;
  } else {
    throw ApiError.badRequest(
      'Please choose an account type: parent or coach request',
    );
  }

  if (mode === 'parent' && roleCode !== 'PARENT') {
    throw ApiError.badRequest('Parent registration only accepts parent role');
  }

  if (mode === 'coach-request' && roleCode !== 'COACH') {
    throw ApiError.badRequest(
      'Coach request registration only accepts coach role',
    );
  }

  if (mode === 'general') {
    throw ApiError.badRequest(
      'General user registration is not enabled yet. Please choose parent or coach request.',
    );
  }

  const email = input.email.toLowerCase().trim();

  const [existingEmail, existingPhone, role] = await Promise.all([
    prisma.user.findFirst({ where: { email, deletedAt: null } }),
    input.phone
      ? prisma.user.findFirst({
        where: { phone: input.phone, deletedAt: null },
      })
      : Promise.resolve(null),
    resolveRole(roleCode),
  ]);

  if (existingEmail) {
    throw ApiError.conflict('Email already in use');
  }

  if (existingPhone) {
    throw ApiError.conflict('Phone already in use');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const status: RecordStatus = mode === 'coach-request' ? 'TRIAL' : 'ACTIVE';

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone ?? null,
        roleId: role.id,
        roleCode,
        locale: 'en',
        status,
      },
    });

    if (mode === 'parent') {
      await tx.parent.create({
        data: {
          parentCode: createCode('PAR'),
          userId: user.id,
          status: 'ACTIVE',
          nationality: input.nationality ?? null,
        },
      });
    }

    if (mode === 'coach-request') {
      const admins = await tx.user.findMany({
        where: {
          roleCode: 'ADMIN',
          deletedAt: null,
          status: 'ACTIVE',
        },
        select: { id: true },
      });

      if (admins.length) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            title: 'New coach registration request',
            body: `${input.firstName} ${input.lastName} requested to register as a coach.`,
            read: false,
          })),
        });
      }
    }

    return user;
  });

  return {
    id: result.id,
    email: result.email,
    firstName: result.firstName,
    lastName: result.lastName,
    phone: result.phone,
    role: result.roleCode,
    locale: result.locale,
    status: result.status,
  };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { role: true, parent: true, coach: true },
  });

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const isPendingCoach =
    user.roleCode === 'COACH' && user.status === 'TRIAL';

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: isPendingCoach ? 'guest' : user.roleCode.toLowerCase(),
    locale: user.locale,
    status: user.status,
    parentId: user.parent?.id ?? null,
    coachId: user.coach?.id ?? null,
  };
}