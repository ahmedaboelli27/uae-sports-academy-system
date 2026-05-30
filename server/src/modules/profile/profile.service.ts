import {
    BadRequestException,
    ConflictException,
    Inject,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

import { PrismaService } from '../../prisma/prisma.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';

type ProfileUser = Prisma.UserGetPayload<{
    include: {
        role: true;
        parent: true;
        coach: true;
    };
}>;

export interface UploadedAvatarFile {
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
}

function cleanOptional(value: string | undefined | null) {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
}

function serializeProfile(user: ProfileUser) {
    return {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.roleCode,
        locale: user.locale,
        status: user.status,
        parentId: user.parent?.id ?? null,
        coachId: user.coach?.id ?? null,
        nationality:
            user.roleCode === 'PARENT'
                ? user.parent?.nationality ?? null
                : user.roleCode === 'COACH'
                    ? user.coach?.nationality ?? null
                    : null,
    };
}

@Injectable()
export class ProfileService {
    constructor(
        @Inject(PrismaService)
        private readonly prisma: PrismaService,
    ) { }

    async getProfile(userId: string) {
        const user = await this.prisma.user.findFirst({
            where: { id: userId, deletedAt: null },
            include: { role: true, parent: true, coach: true },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        return serializeProfile(user);
    }

    async updateProfile(userId: string, dto: UpdateProfileDto) {
        const existingUser = await this.prisma.user.findFirst({
            where: { id: userId, deletedAt: null },
            include: { role: true, parent: true, coach: true },
        });

        if (!existingUser) {
            throw new NotFoundException('User not found');
        }

        if (dto.email) {
            const email = dto.email.toLowerCase().trim();
            const existingEmail = await this.prisma.user.findFirst({
                where: {
                    email,
                    id: { not: userId },
                    deletedAt: null,
                },
            });

            if (existingEmail) {
                throw new ConflictException('Email already in use');
            }
        }

        if (dto.phone) {
            const existingPhone = await this.prisma.user.findFirst({
                where: {
                    phone: dto.phone.trim(),
                    id: { not: userId },
                    deletedAt: null,
                },
            });

            if (existingPhone) {
                throw new ConflictException('Phone already in use');
            }
        }

        const updatedUser = await this.prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: userId },
                data: {
                    ...(dto.firstName !== undefined
                        ? { firstName: dto.firstName.trim() }
                        : {}),
                    ...(dto.lastName !== undefined
                        ? { lastName: dto.lastName.trim() }
                        : {}),
                    ...(dto.email !== undefined
                        ? { email: dto.email.toLowerCase().trim() }
                        : {}),
                    ...(dto.phone !== undefined ? { phone: cleanOptional(dto.phone) } : {}),
                    ...(dto.locale !== undefined
                        ? { locale: dto.locale.trim() || existingUser.locale }
                        : {}),
                },
            });

            if (dto.nationality !== undefined) {
                const nationality = cleanOptional(dto.nationality);

                if (existingUser.roleCode === 'PARENT' && existingUser.parent) {
                    await tx.parent.update({
                        where: { id: existingUser.parent.id },
                        data: { nationality },
                    });
                }

                if (existingUser.roleCode === 'COACH' && existingUser.coach) {
                    await tx.coach.update({
                        where: { id: existingUser.coach.id },
                        data: { nationality },
                    });
                }
            }

            const refreshed = await tx.user.findFirst({
                where: { id: userId, deletedAt: null },
                include: { role: true, parent: true, coach: true },
            });

            if (!refreshed) {
                throw new NotFoundException('User not found');
            }

            return refreshed;
        });

        return serializeProfile(updatedUser);
    }

    async changePassword(userId: string, dto: ChangePasswordDto) {
        if (dto.newPassword !== dto.confirmPassword) {
            throw new BadRequestException('New password and confirmation do not match');
        }

        if (dto.currentPassword === dto.newPassword) {
            throw new BadRequestException(
                'New password must be different from current password',
            );
        }

        const user = await this.prisma.user.findFirst({
            where: { id: userId, deletedAt: null },
            select: { id: true, passwordHash: true },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        const validCurrentPassword = await bcrypt.compare(
            dto.currentPassword,
            user.passwordHash,
        );

        if (!validCurrentPassword) {
            throw new UnauthorizedException('Current password is incorrect');
        }

        const passwordHash = await bcrypt.hash(dto.newPassword, 10);

        await this.prisma.user.update({
            where: { id: user.id },
            data: { passwordHash },
        });

        return { changed: true };
    }

    async uploadAvatar(userId: string, file?: UploadedAvatarFile) {
        if (!file) {
            throw new BadRequestException('Avatar file is required');
        }

        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

        if (!allowedTypes.includes(file.mimetype)) {
            throw new BadRequestException('Avatar must be JPEG, PNG, or WEBP');
        }

        const maxSize = 2 * 1024 * 1024;

        if (file.size > maxSize) {
            throw new BadRequestException('Avatar must be smaller than 2MB');
        }

        if (!file.buffer?.length) {
            throw new BadRequestException('Avatar file is empty');
        }

        const originalExtension = extname(file.originalname).toLowerCase();
        const extension =
            originalExtension ||
            (file.mimetype === 'image/png'
                ? '.png'
                : file.mimetype === 'image/webp'
                    ? '.webp'
                    : '.jpg');

        const fileName = `${userId}-${randomUUID()}${extension}`;
        const uploadDir = join(process.cwd(), 'public', 'uploads', 'avatars');
        const filePath = join(uploadDir, fileName);

        await mkdir(uploadDir, { recursive: true });
        await writeFile(filePath, file.buffer);

        const avatarUrl = `/uploads/avatars/${fileName}`;

        await this.prisma.user.update({
            where: { id: userId },
            data: { avatarUrl },
        });

        return this.getProfile(userId);
    }
}