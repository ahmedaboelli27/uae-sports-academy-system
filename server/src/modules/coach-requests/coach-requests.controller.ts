import {
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CoachRequestsService } from './coach-requests.service.js';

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
@Controller('admin/coach-requests')
export class CoachRequestsController {
  constructor(
    @Inject(CoachRequestsService)
    private readonly coachRequestsService: CoachRequestsService,
  ) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    const requests = await this.coachRequestsService.listRequests(user);
    return success(requests, 'Coach requests loaded');
  }

  @Patch(':userId/approve')
  async approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
  ) {
    const result = await this.coachRequestsService.approveRequest(user, userId);
    return success(result, 'Coach request approved');
  }

  @Patch(':userId/reject')
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
  ) {
    const result = await this.coachRequestsService.rejectRequest(user, userId);
    return success(result, 'Coach request rejected');
  }
}
