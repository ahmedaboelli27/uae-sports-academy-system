import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { createAttendanceSchema } from '../attendance/attendance.validation.js';
import { CoachPortalService } from './coach-portal.service.js';

interface AuthenticatedUser {
  id?: string;
  userId?: string;
  sub?: string;
  role?: string;
  roleCode?: string;
}

function success<T>(data: T, message = 'Success') {
  return {
    success: true,
    message,
    data,
  };
}

@UseGuards(JwtAuthGuard)
@Controller('coach')
export class CoachPortalController {
  constructor(
    @Inject(CoachPortalService)
    private readonly coachPortalService: CoachPortalService,
  ) {}

  

  @Post('attendance')
  async saveAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: unknown,
  ) {
    const payload = createAttendanceSchema.parse(body);
    const record = await this.coachPortalService.saveAttendance(user, payload);
    return success(record, 'Attendance saved');
  }

  @Get('sessions')
  async listSessions(@CurrentUser() user: AuthenticatedUser) {
    const sessions = await this.coachPortalService.listSessions(user);
    return success(sessions, 'Coach sessions loaded');
  }

  @Get('sessions/:id')
  async getSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const session = await this.coachPortalService.getSessionById(user, id);
    return success(session, 'Coach session loaded');
  }

  @Get('dashboard')
  async dashboard(
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data =
      await this.coachPortalService.getDashboardData(user);

    return success(data, 'Coach dashboard loaded');
  }

  @Get('students')
  async listStudents(@CurrentUser() user: AuthenticatedUser) {
    const result = await this.coachPortalService.listStudents(user);
    return success(result, 'Coach students loaded');
  }

  @Get('students/:id')
  async getStudent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const student = await this.coachPortalService.getStudentById(user, id);
    return success(student, 'Coach student loaded');
  }
}
