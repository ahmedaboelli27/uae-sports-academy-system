import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

interface AuthenticatedUser {
  id?: string;
  userId?: string;
  sub?: string;
}

function getUserId(user: AuthenticatedUser) {
  const userId = user.id ?? user.userId ?? user.sub;

  if (!userId) {
    throw new ForbiddenException('Authenticated user id was not found');
  }

  return userId;
}

function createCode(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

@Injectable()
export class CoachRequestsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) { }

  private async assertAdmin(user: AuthenticatedUser) {
    const userId = getUserId(user);

    const dbUser = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
        status: 'ACTIVE',
      },
      select: {
        id: true,
        roleCode: true,
      },
    });

    if (!dbUser || dbUser.roleCode !== 'ADMIN') {
      throw new ForbiddenException('Only admin accounts can manage coach requests');
    }

    return dbUser;
  }

  async listRequests(user: AuthenticatedUser) {
    await this.assertAdmin(user);

    return this.prisma.user.findMany({
      where: {
        roleCode: 'COACH',
        status: 'TRIAL',
        deletedAt: null,
        coach: null,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        status: true,
        roleCode: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async approveRequest(user: AuthenticatedUser, coachUserId: string) {
    await this.assertAdmin(user);

    const coachUser = await this.prisma.user.findFirst({
      where: {
        id: coachUserId,
        roleCode: 'COACH',
        deletedAt: null,
        status: 'TRIAL',
      },
      include: {
        coach: true,
      },
    });

    if (!coachUser) {
      throw new NotFoundException('Pending coach request not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: coachUser.id },
        data: {
          status: 'ACTIVE',
        },
      });

      const coach =
        coachUser.coach ??
        (await tx.coach.create({
          data: {
            coachCode: createCode('COA'),
            userId: updatedUser.id,
            status: 'ACTIVE',
            specialties: [],
          },
        }));

      return {
        user: updatedUser,
        coach,
        approved: true,
      };
    });
  }

  async rejectRequest(user: AuthenticatedUser, coachUserId: string) {
    await this.assertAdmin(user);

    const coachUser = await this.prisma.user.findFirst({
      where: {
        id: coachUserId,
        roleCode: 'COACH',
        deletedAt: null,
      },
      include: {
        coach: true,
      },
    });

    if (!coachUser) {
      throw new NotFoundException('Coach request not found');
    }

    await this.prisma.$transaction(async (tx) => {
      if (coachUser.coach) {
        await tx.coach.delete({
          where: { id: coachUser.coach.id },
        });
      }

      await tx.notification.deleteMany({
        where: {
          userId: coachUser.id,
        },
      });

      await tx.user.delete({
        where: { id: coachUser.id },
      });
    });

    return {
      id: coachUserId,
      rejected: true,
      deleted: true,
    };
  }
}
