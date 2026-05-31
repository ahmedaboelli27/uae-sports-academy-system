import {
    Controller,
    Delete,
    Get,
    Inject,
    Param,
    UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ParentPortalService } from './parent-portal.service.js';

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

@UseGuards(JwtAuthGuard)
@Controller('parent')
export class ParentPortalController {
    constructor(
        @Inject(ParentPortalService)
        private readonly parentPortalService: ParentPortalService,
    ) { }

    @Get('children')
    async listChildren(@CurrentUser() user: AuthenticatedUser) {
        const result = await this.parentPortalService.listChildren(user);
        return success(result, 'Children loaded');
    }

    @Get('children/:childId')
    async getChildById(
        @CurrentUser() user: AuthenticatedUser,
        @Param('childId') childId: string,
    ) {
        const result = await this.parentPortalService.getChildById(user, childId);
        return success(result, 'Child loaded');
    }

    @Delete('children/:childId')
    async removeChild(
        @CurrentUser() user: AuthenticatedUser,
        @Param('childId') childId: string,
    ) {
        const result = await this.parentPortalService.removeChild(user, childId);
        return success(result, 'Child removed');
    }
}