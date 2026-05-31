import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { CoachRequestsController } from './coach-requests.controller.js';
import { CoachRequestsService } from './coach-requests.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [CoachRequestsController],
  providers: [CoachRequestsService],
})
export class CoachRequestsModule {}
