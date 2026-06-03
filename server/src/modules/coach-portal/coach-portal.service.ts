import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

interface AuthenticatedUser {
  id?: string;
  userId?: string;
  sub?: string;
  role?: string;
  roleCode?: string;
}

@Injectable()
export class CoachPortalService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) { }

  private async getCoachForUser(user: AuthenticatedUser) {
    const userId = user.id ?? user.userId ?? user.sub;

    if (!userId) {
      throw new ForbiddenException('Authenticated user id was not found');
    }

    const coach = await this.prisma.coach.findFirst({
      where: {
        userId,
        deletedAt: null,
      },
      include: {
        user: true,
      },
    });

    if (!coach) {
      throw new NotFoundException('Coach profile was not found for this user');
    }

    return coach;
  }

  async listStudents(user: AuthenticatedUser) {
    const coach = await this.getCoachForUser(user);

    const students = await this.prisma.student.findMany({
      where: {
        coachId: coach.id,
        deletedAt: null,
        status: { not: 'INACTIVE' },
      },
      include: {
        parent: {
          include: {
            user: true,
          },
        },
        branch: true,
        program: true,
        coach: {
          include: {
            user: true,
          },
        },
        attendanceRecords: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 20,
        },
      },
      orderBy: {
        firstName: 'asc',
      },
    });

    return {
      coach,
      students,
    };
  }
  async getStudentById(user: AuthenticatedUser, studentId: string) {
    const coach = await this.getCoachForUser(user);

    const student = await this.prisma.student.findFirst({
      where: {
        id: studentId,
        coachId: coach.id,
        deletedAt: null,
      },
      include: {
        parent: {
          include: {
            user: true,
          },
        },
        branch: true,
        program: true,
        coach: {
          include: {
            user: true,
          },
        },
        attendanceRecords: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 100,
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return student;
  }

  async getDashboardData(user: AuthenticatedUser) {
    const coach = await this.getCoachForUser(user);

    const students = await this.prisma.student.findMany({
      where: {
        coachId: coach.id,
        deletedAt: null,
      },
      include: {
        attendanceRecords: true,
      },
    });

    const totalAssignedPlayers = students.length;

    const attendanceRates = students.map((student) => {
      const records = student.attendanceRecords ?? [];

      if (!records.length) return 0;

      const present = records.filter((record) => {
        const status = String(record.status ?? '').toLowerCase();
        return status === 'present' || status === 'completed';
      }).length;

      return Math.round((present / records.length) * 100);
    });

    const averageAttendance =
      attendanceRates.length > 0
        ? Math.round(
          attendanceRates.reduce((a, b) => a + b, 0) /
          attendanceRates.length,
        )
        : 0;

    return {
      coachId: coach.id,
      totalAssignedPlayers,
      averageAttendance,
      activePlayers: students.filter(
        (student) => String(student.status).toUpperCase() === 'ACTIVE',
      ).length,
      followUpPlayers: attendanceRates.filter(
        (rate) => rate < 75,
      ).length,
    };
  }


  private async enrichSession<T extends {
    coachId: string;
    branchId: string;
    programId: string;
    capacity: number;
    attendanceRecords?: unknown[];
  }>(session: T) {
    const studentsCount = await this.prisma.student.count({
      where: {
        coachId: session.coachId,
        branchId: session.branchId,
        programId: session.programId,
        deletedAt: null,
        status: 'ACTIVE',
      },
    });

    const attendanceCount =
      session.attendanceRecords?.filter((record) =>
        String((record as any).status ?? '').toUpperCase() === 'PRESENT'
      ).length ?? 0;

    return {
      ...session,
      studentsCount,
      attendanceCount,
      remainingSeats: Math.max(session.capacity - studentsCount, 0),
    };
  }

  async listSessions(user: AuthenticatedUser) {
    const coach = await this.getCoachForUser(user);

    const sessions = await this.prisma.scheduleSession.findMany({
      where: {
        coachId: coach.id,
        deletedAt: null,
      },
      include: {
        branch: true,
        program: true,
        coach: {
          include: {
            user: true,
          },
        },
        attendanceRecords: {
          where: {
            deletedAt: null,
          },
          include: {
            student: true,
          },
          orderBy: {
            recordedAt: 'desc',
          },
        },
      },
      orderBy: {
        startAt: 'asc',
      },
    });

    return Promise.all(sessions.map((session) => this.enrichSession(session)));
  }

  async getSessionById(user: AuthenticatedUser, sessionId: string) {
    const coach = await this.getCoachForUser(user);

    const session = await this.prisma.scheduleSession.findFirst({
      where: {
        id: sessionId,
        coachId: coach.id,
        deletedAt: null,
      },
      include: {
        branch: true,
        program: true,
        coach: {
          include: {
            user: true,
          },
        },
        attendanceRecords: {
          where: {
            deletedAt: null,
          },
          include: {
            student: true,
          },
          orderBy: {
            recordedAt: 'desc',
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    return this.enrichSession(session);
  }

  async saveAttendance(
    user: AuthenticatedUser,
    input: {
      sessionId: string;
      studentId: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
      recordedAt?: string;
      recordedByUserId?: string | null;
      notes?: string | null;
    },
  ) {
    const coach = await this.getCoachForUser(user);

    const session = await this.prisma.scheduleSession.findFirst({
      where: {
        id: input.sessionId,
        coachId: coach.id,
        deletedAt: null,
      },
    });

    if (!session) {
      throw new ForbiddenException('This session is not assigned to this coach');
    }

    const student = await this.prisma.student.findFirst({
      where: {
        id: input.studentId,
        coachId: coach.id,
        deletedAt: null,
      },
    });

    if (!student) {
      throw new ForbiddenException('This student is not assigned to this coach');
    }

    const existingRecord = await this.prisma.attendanceRecord.findFirst({
      where: {
        sessionId: input.sessionId,
        studentId: input.studentId,
        deletedAt: null,
      },
    });

    if (existingRecord) {
      return this.prisma.attendanceRecord.update({
        where: { id: existingRecord.id },
        data: {
          status: input.status,
          recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
          recordedByUserId: input.recordedByUserId ?? user.id ?? user.userId ?? user.sub ?? null,
          notes: input.notes ?? null,
        },
        include: {
          session: true,
          student: true,
        },
      });
    }

    return this.prisma.attendanceRecord.create({
      data: {
        id: `att-${Date.now()}-${input.studentId}`,
        sessionId: input.sessionId,
        studentId: input.studentId,
        status: input.status,
        recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
        recordedByUserId: input.recordedByUserId ?? user.id ?? user.userId ?? user.sub ?? null,
        notes: input.notes ?? null,
      },
      include: {
        session: true,
        student: true,
      },
    });
  }
}
