import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import {
  AdminChildRegistrationRequestsController,
  ParentChildRegistrationRequestsController,
} from './child-registration-requests.nest-controller.js';

@Module({
  imports: [AuthModule],
  controllers: [
    ParentChildRegistrationRequestsController,
    AdminChildRegistrationRequestsController,
  ],
})
export class ChildRegistrationRequestsModule {}
