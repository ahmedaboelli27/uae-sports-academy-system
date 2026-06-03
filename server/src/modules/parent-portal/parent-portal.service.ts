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

@Injectable()
export class ParentPortalService {
    constructor(
        @Inject(PrismaService)
        private readonly prisma: PrismaService,
    ) { }

    private async getParentForUser(user: AuthenticatedUser) {
        const userId = getUserId(user);

        const dbUser = await this.prisma.user.findFirst({
            where: {
                id: userId,
                deletedAt: null,
            },
            select: {
                id: true,
                roleCode: true,
            },
        });

        if (!dbUser || dbUser.roleCode !== 'PARENT') {
            throw new ForbiddenException('Only parent accounts can access parent portal');
        }

        const parent = await this.prisma.parent.findFirst({
            where: {
                userId,
                deletedAt: null,
            },
            include: {
                user: true,
            },
        });

        if (!parent) {
            throw new ForbiddenException('Parent profile was not found for this user');
        }

        return parent;
    }

    async listChildren(user: AuthenticatedUser) {
        const parent = await this.getParentForUser(user);

        const students = await this.prisma.student.findMany({
            where: {
                parentId: parent.id,
                deletedAt: null,
                status: { not: 'INACTIVE' },
            },
            orderBy: { createdAt: 'desc' },
            include: {
                parent: {
                    include: { user: true },
                },
                program: true,
                subscriptions: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
                invoices: {
                    orderBy: { createdAt: 'desc' },
                    take: 5,
                },
                payments: {
                    orderBy: { createdAt: 'desc' },
                    take: 5,
                },
            },
        });

        return {
            parent,
            children: students,
        };
    }

    async getChildById(user: AuthenticatedUser, childId: string) {
        const parent = await this.getParentForUser(user);

        const child = await this.prisma.student.findFirst({
            where: {
                id: childId,
                parentId: parent.id,
                deletedAt: null,
            },
            include: {
                parent: {
                    include: { user: true },
                },
                program: true,
                subscriptions: {
                    orderBy: { createdAt: 'desc' },
                    take: 5,
                },
                invoices: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    include: {
                        payments: true,
                    },
                },
                payments: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                },
                attendanceRecords: {
                    orderBy: { createdAt: 'desc' },
                    take: 12,
                    include: {
                        session: {
                            include: {
                                coach: { include: { user: true } },
                                program: true,
                            },
                        },
                    },
                },
            },
        });

        if (!child) {
            throw new NotFoundException('Child not found');
        }

        return {
            parent,
            child,
        };
    }

    async updateChild(user: AuthenticatedUser, childId: string, input: {
        firstName?: string;
        lastName?: string;
        dateOfBirth?: string;
        gender?: 'MALE' | 'FEMALE';
        photoUrl?: string | null;
        medicalNotes?: string | null;
    }) {
        const parent = await this.getParentForUser(user);

        const child = await this.prisma.student.findFirst({
            where: {
                id: childId,
                parentId: parent.id,
                deletedAt: null,
            },
        });

        if (!child) {
            throw new NotFoundException('Child not found');
        }

        const updated = await this.prisma.student.update({
            where: { id: child.id },
            data: {
                ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
                ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
                ...(input.dateOfBirth !== undefined ? { dateOfBirth: new Date(input.dateOfBirth) } : {}),
                ...(input.gender !== undefined ? { gender: input.gender } : {}),
                ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
                ...(input.medicalNotes !== undefined ? { medicalNotes: input.medicalNotes } : {}),
            },
            include: {
                parent: { include: { user: true } },
                program: true,
                branch: true,
                subscriptions: {
                    orderBy: { createdAt: 'desc' },
                    take: 5,
                },
                invoices: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    include: { payments: true },
                },
                payments: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                },
            },
        });

        return {
            parent,
            child: updated,
        };
    }

    async removeChild(user: AuthenticatedUser, childId: string) {
        const parent = await this.getParentForUser(user);

        const child = await this.prisma.student.findFirst({
            where: {
                id: childId,
                parentId: parent.id,
                deletedAt: null,
            },
        });

        if (!child) {
            throw new NotFoundException('Child not found');
        }

        const updated = await this.prisma.student.update({
            where: { id: child.id },
            data: {
                status: 'INACTIVE',
                deletedAt: null,
            },
        });

        return {
            id: updated.id,
            removed: true,
            status: 'inactive',
        };
    }
}
