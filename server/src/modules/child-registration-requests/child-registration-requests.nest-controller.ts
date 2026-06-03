import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { submitChildRequestSchema } from './child-registration-requests.validation.js';
import * as service from './child-registration-requests.service.js';
import { prisma } from '../../db/prisma.js';

type AuthUser = {
  id?: string;
  userId?: string;
  sub?: string;
};

function success<T>(data: T, message = 'Success') {
  return {
    success: true,
    message,
    data,
  };
}

@UseGuards(JwtAuthGuard)
@Controller('parent/child-registration-requests')
export class ParentChildRegistrationRequestsController {
  @Get('options')
  async options() {
    const [branches, programs] = await Promise.all([
      prisma.branch.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, city: true },
      }),
      prisma.program.findMany({
        where: { deletedAt: null },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, programCode: true },
      }),
    ]);

    return success({ branches, programs }, 'Child registration options loaded');
  }

  @Post()
  async submit(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const payload = submitChildRequestSchema.parse(body);
    const result = await service.submitChildRequest(user, payload);

    return success(result, 'يتم مراجعة طلبك وسوف نقوم بالرد عليك');
  }
}

@UseGuards(JwtAuthGuard)
@Controller('admin/child-registration-requests')
export class AdminChildRegistrationRequestsController {
  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const result = await service.listChildRequests(user);
    return success(result, 'Child registration requests loaded');
  }

  @Patch(':id/approve')
  async approve(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const result = await service.approveChildRequest(user, id);
    return success(result, 'Child registration request approved');
  }

  @Patch(':id/reject')
  async reject(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const result = await service.rejectChildRequest(user, id);
    return success(result, 'Child registration request rejected');
  }
}
