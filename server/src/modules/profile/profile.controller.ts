import {
    Body,
    Controller,
    Get,
    Inject,
    Patch,
    Post,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import {
    ProfileService,
    type UploadedAvatarFile,
} from './profile.service.js';

interface AuthenticatedUser {
    id?: string;
    userId?: string;
    sub?: string;
}

function success<T>(data: T, message = 'Success') {
    return {
        success: true,
        message,
        data,
    };
}

function getUserId(user: AuthenticatedUser) {
    const userId = user.id ?? user.userId ?? user.sub;

    if (!userId) {
        throw new Error('Authenticated user id was not found');
    }

    return userId;
}

@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
    constructor(
        @Inject(ProfileService)
        private readonly profileService: ProfileService,
    ) { }

    @Get()
    async getProfile(@CurrentUser() user: AuthenticatedUser) {
        const profile = await this.profileService.getProfile(getUserId(user));
        return success(profile, 'Profile loaded');
    }

    @Patch()
    async updateProfile(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: UpdateProfileDto,
    ) {
        const profile = await this.profileService.updateProfile(getUserId(user), dto);
        return success(profile, 'Profile updated');
    }

    @Patch('change-password')
    async changePassword(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: ChangePasswordDto,
    ) {
        const result = await this.profileService.changePassword(getUserId(user), dto);
        return success(result, 'Password changed');
    }

    @Post('avatar')
    @UseInterceptors(FileInterceptor('avatar'))
    async uploadAvatar(
        @CurrentUser() user: AuthenticatedUser,
        @UploadedFile() file?: UploadedAvatarFile,
    ) {
        const profile = await this.profileService.uploadAvatar(getUserId(user), file);
        return success(profile, 'Avatar updated');
    }
}