import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module.js';
import { CoachPortalController } from './coach-portal.controller.js';
import { CoachPortalService } from './coach-portal.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [CoachPortalController],
  providers: [CoachPortalService],
})
export class CoachPortalModule {}
