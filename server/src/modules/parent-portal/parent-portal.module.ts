import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { ParentPortalController } from './parent-portal.controller.js';
import { ParentPortalService } from './parent-portal.service.js';

@Module({
    imports: [AuthModule, PrismaModule],
    controllers: [ParentPortalController],
    providers: [ParentPortalService],
})
export class ParentPortalModule { }