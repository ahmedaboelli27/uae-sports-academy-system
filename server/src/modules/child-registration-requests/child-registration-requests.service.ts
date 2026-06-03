import { prisma } from '../../db/prisma.js';
import { ApiError } from '../../utils/ApiError.js';

type AuthUser = {
  id?: string;
  userId?: string;
  sub?: string;
};

type SubmitChildRequestInput = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender?: 'MALE' | 'FEMALE' | 'male' | 'female' | null;
  branchId?: string | null;
  programId?: string | null;
  photoUrl?: string | null;
  medicalNotes?: string | null;
};

function getUserId(user: AuthUser) {
  const userId = user.id ?? user.userId ?? user.sub;

  if (!userId) {
    throw ApiError.unauthorized('Authenticated user id was not found');
  }

  return userId;
}

function createStudentCode() {
  return `STU-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

async function getParentByUser(user: AuthUser) {
  const userId = getUserId(user);

  const parent = await prisma.parent.findFirst({
    where: {
      userId,
      deletedAt: null,
    },
  });

  if (!parent) {
    throw ApiError.forbidden('Only parent accounts can submit child requests');
  }

  return parent;
}

async function assertAdmin(user: AuthUser) {
  const userId = getUserId(user);

  const admin = await prisma.user.findFirst({
    where: {
      id: userId,
      roleCode: 'ADMIN',
      status: 'ACTIVE',
      deletedAt: null,
    },
  });

  if (!admin) {
    throw ApiError.forbidden('Only admin accounts can manage child requests');
  }

  return admin;
}

export async function submitChildRequest(
  user: AuthUser,
  input: SubmitChildRequestInput,
) {
  const parent = await getParentByUser(user);

  return prisma.childRegistrationRequest.create({
    data: {
      parentId: parent.id,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      dateOfBirth: new Date(input.dateOfBirth),
      gender: input.gender ? String(input.gender).toUpperCase() as never : null,
      branchId: input.branchId ?? null,
      programId: input.programId ?? null,
      photoUrl: input.photoUrl ?? null,
      medicalNotes: input.medicalNotes ?? null,
      status: 'PENDING',
    },
    include: {
      parent: {
        include: {
          user: true,
        },
      },
      branch: true,
      program: true,
    },
  });
}

export async function listChildRequests(user: AuthUser) {
  await assertAdmin(user);

  return prisma.childRegistrationRequest.findMany({
    where: {
      status: 'PENDING',
    },
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      parent: {
        include: {
          user: true,
        },
      },
      branch: true,
      program: true,
    },
  });
}

export async function approveChildRequest(user: AuthUser, requestId: string) {
  await assertAdmin(user);

  const request = await prisma.childRegistrationRequest.findFirst({
    where: {
      id: requestId,
      status: 'PENDING',
    },
    include: {
      parent: true,
    },
  });

  if (!request) {
    throw ApiError.notFound('Child registration request not found');
  }

  return prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
      data: {
        studentCode: createStudentCode(),
        parentId: request.parentId,
        firstName: request.firstName,
        lastName: request.lastName,
        dateOfBirth: request.dateOfBirth,
        gender: request.gender,
        branchId: request.branchId,
        programId: request.programId,
        photoUrl: request.photoUrl,
        medicalNotes: request.medicalNotes,
        status: 'ACTIVE',
      },
      include: {
        parent: {
          include: {
            user: true,
          },
        },
        branch: true,
        program: true,
      },
    });

    const updatedRequest = await tx.childRegistrationRequest.update({
      where: {
        id: request.id,
      },
      data: {
        status: 'APPROVED',
      },
    });

    return {
      approved: true,
      request: updatedRequest,
      student,
    };
  });
}

export async function rejectChildRequest(user: AuthUser, requestId: string) {
  await assertAdmin(user);

  const request = await prisma.childRegistrationRequest.findFirst({
    where: {
      id: requestId,
      status: 'PENDING',
    },
  });

  if (!request) {
    throw ApiError.notFound('Child registration request not found');
  }

  const rejected = await prisma.childRegistrationRequest.update({
    where: {
      id: request.id,
    },
    data: {
      status: 'REJECTED',
    },
  });

  return {
    rejected: true,
    request: rejected,
  };
}
