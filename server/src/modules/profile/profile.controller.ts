import {
    Body,
    Controller,
    Get,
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
    id: string;
}

function success<T>(data: T, message = 'Success') {
    return {
        success: true,
        message,
        data,
    };
}

@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
    constructor(private readonly profileService: ProfileService) { }

    @Get()
    async getProfile(@CurrentUser() user: AuthenticatedUser) {
        const profile = await this.profileService.getProfile(user.id);
        return success(profile, 'Profile loaded');
    }

    @Patch()
    async updateProfile(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: UpdateProfileDto,
    ) {
        const profile = await this.profileService.updateProfile(user.id, dto);
        return success(profile, 'Profile updated');
    }

    @Patch('change-password')
    async changePassword(
        @CurrentUser() user: AuthenticatedUser,
        @Body() dto: ChangePasswordDto,
    ) {
        const result = await this.profileService.changePassword(user.id, dto);
        return success(result, 'Password changed');
    }

    @Post('avatar')
    @UseInterceptors(FileInterceptor('avatar'))
    async uploadAvatar(
        @CurrentUser() user: AuthenticatedUser,
        @UploadedFile() file?: UploadedAvatarFile,
    ) {
        const profile = await this.profileService.uploadAvatar(user.id, file);
        return success(profile, 'Avatar updated');
    }
}