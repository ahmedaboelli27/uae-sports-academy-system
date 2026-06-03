import { prisma } from '../../db/prisma.js';

const notDeleted = { deletedAt: null };
const currency = 'AED';

function startOfDay(date = new Date()) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date = new Date()) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfMonthOffset(offset: number) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + offset, 1, 0, 0, 0, 0);
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(date: Date) {
  return date.toLocaleString('en', { month: 'short' });
}

function dayLabel(date: Date) {
  return date.toLocaleString('en', { weekday: 'short' });
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-AE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-AE').format(value);
}

function calculateChange(current: number, previous: number) {
  if (!previous) {
    return current > 0 ? 100 : 0;
  }

  return Math.round(((current - previous) / previous) * 100);
}

function trendFromChange(change: number): 'up' | 'down' | 'neutral' {
  if (change > 0) return 'up';
  if (change < 0) return 'down';
  return 'neutral';
}

function signedPercent(change: number) {
  return `${change > 0 ? '+' : ''}${change}%`;
}

function safeRate(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function relativeTime(date: Date) {
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.max(0, Math.round(diffMs / 60000));

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

async function buildRevenueByMonth() {
  const firstMonth = startOfMonthOffset(-5);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = startOfMonthOffset(index - 5);
    return {
      key: monthKey(date),
      month: monthLabel(date),
      revenue: 0,
      subscriptions: 0,
    };
  });

  const [payments, subscriptions] = await Promise.all([
    prisma.payment.findMany({
      where: {
        status: 'PAID',
        paidAt: { gte: firstMonth },
        ...notDeleted,
      },
      select: { amount: true, paidAt: true, createdAt: true },
    }),
    prisma.subscription.findMany({
      where: {
        createdAt: { gte: firstMonth },
        ...notDeleted,
      },
      select: { createdAt: true },
    }),
  ]);

  const index = new Map(months.map((item) => [item.key, item]));

  for (const payment of payments) {
    const date = payment.paidAt ?? payment.createdAt;
    const item = index.get(monthKey(date));
    if (item) {
      item.revenue += Number(payment.amount ?? 0);
    }
  }

  for (const subscription of subscriptions) {
    const item = index.get(monthKey(subscription.createdAt));
    if (item) {
      item.subscriptions += 1;
    }
  }

  return months.map(({ key: _key, ...item }) => item);
}

async function buildAttendanceTrend() {
  const start = startOfDay(addDays(new Date(), -6));
  const records = await prisma.attendanceRecord.findMany({
    where: {
      recordedAt: { gte: start },
      ...notDeleted,
    },
    select: { status: true, recordedAt: true },
  });

  return Array.from({ length: 7 }, (_, index) => {
    const day = startOfDay(addDays(new Date(), index - 6));
    const nextDay = addDays(day, 1);
    const dayRecords = records.filter(
      (record) => record.recordedAt >= day && record.recordedAt < nextDay,
    );
    const present = dayRecords.filter((record) => record.status === 'PRESENT').length;
    const late = dayRecords.filter((record) => record.status === 'LATE').length;
    const absences = dayRecords.filter((record) => record.status === 'ABSENT').length;

    return {
      day: dayLabel(day),
      attendanceRate: safeRate(present + late, dayRecords.length),
      absences,
    };
  });
}

async function buildProgramDistribution() {
  const grouped = await prisma.student.groupBy({
    by: ['programId'],
    where: {
      ...notDeleted,
      programId: { not: null },
    },
    _count: { _all: true },
  });

  const programIds = grouped
    .map((item) => item.programId)
    .filter((id): id is string => Boolean(id));

  const programs = await prisma.program.findMany({
    where: { id: { in: programIds } },
    select: { id: true, name: true },
  });
  const programNameById = new Map(programs.map((program) => [program.id, program.name]));

  return grouped
    .filter((item) => item.programId)
    .map((item) => ({
      name: programNameById.get(item.programId as string) ?? 'Unassigned Program',
      students: item._count._all,
    }))
    .sort((a, b) => b.students - a.students)
    .slice(0, 8);
}

async function buildBranchPerformance() {
  const [branches, paidPayments, attendanceRecords] = await Promise.all([
    prisma.branch.findMany({
      where: notDeleted,
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            students: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.payment.findMany({
      where: { status: 'PAID', ...notDeleted },
      select: {
        amount: true,
        subscription: { select: { branchId: true } },
      },
    }),
    prisma.attendanceRecord.findMany({
      where: notDeleted,
      select: {
        status: true,
        session: { select: { branchId: true } },
      },
    }),
  ]);

  return branches.map((branch) => {
    const branchPayments = paidPayments.filter(
      (payment) => payment.subscription?.branchId === branch.id,
    );
    const revenue = branchPayments.reduce(
      (total, payment) => total + Number(payment.amount ?? 0),
      0,
    );

    const branchAttendance = attendanceRecords.filter(
      (record) => record.session.branchId === branch.id,
    );
    const attended = branchAttendance.filter(
      (record) => record.status === 'PRESENT' || record.status === 'LATE',
    ).length;

    return {
      branch: branch.name,
      students: branch._count.students,
      revenue,
      attendanceRate: safeRate(attended, branchAttendance.length),
    };
  });
}

async function buildRecentActivities() {
  const [students, payments, attendance, contactMessages] = await Promise.all([
    prisma.student.findMany({
      where: notDeleted,
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        createdAt: true,
        program: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
    prisma.payment.findMany({
      where: notDeleted,
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        amount: true,
        status: true,
        currency: true,
        createdAt: true,
        parent: { select: { user: { select: { firstName: true, lastName: true } } } },
      },
    }),
    prisma.attendanceRecord.findMany({
      where: notDeleted,
      take: 3,
      orderBy: { recordedAt: 'desc' },
      select: {
        id: true,
        status: true,
        recordedAt: true,
        student: { select: { firstName: true, lastName: true } },
        session: { select: { program: { select: { name: true } } } },
      },
    }),
    prisma.contactMessage.findMany({
      where: notDeleted,
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        subject: true,
        createdAt: true,
        user: { select: { firstName: true, lastName: true } },
      },
    }),
  ]);

  const activities = [
    ...students.map((student) => ({
      id: `student-${student.id}`,
      type: 'registration' as const,
      title: 'New student registration',
      description: `${student.firstName} ${student.lastName} joined ${student.program?.name ?? 'an academy program'}${student.branch?.name ? ` - ${student.branch.name}` : ''}.`,
      date: student.createdAt,
    })),
    ...payments.map((payment) => ({
      id: `payment-${payment.id}`,
      type: 'payment' as const,
      title: payment.status === 'PAID' ? 'Payment received' : 'Payment updated',
      description: `${payment.currency ?? currency} ${Number(payment.amount ?? 0).toLocaleString('en-AE')} recorded for ${payment.parent.user.firstName} ${payment.parent.user.lastName}.`,
      date: payment.createdAt,
    })),
    ...attendance.map((record) => ({
      id: `attendance-${record.id}`,
      type: 'attendance' as const,
      title: 'Attendance updated',
      description: `${record.student.firstName} ${record.student.lastName} marked ${record.status.toLowerCase()} for ${record.session.program.name}.`,
      date: record.recordedAt,
    })),
    ...contactMessages.map((message) => ({
      id: `contact-${message.id}`,
      type: 'trial' as const,
      title: 'New contact message',
      description: `${message.user.firstName} ${message.user.lastName}: ${message.subject}`,
      date: message.createdAt,
    })),
  ];

  return activities
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 8)
    .map((activity) => ({
      id: activity.id,
      type: activity.type,
      title: activity.title,
      description: activity.description,
      time: relativeTime(activity.date),
    }));
}

async function buildAlerts() {
  const today = startOfDay();
  const [pendingPayments, overdueInvoices, expiredSubscriptions, newContactMessages] =
    await Promise.all([
      prisma.payment.count({ where: { status: 'PENDING', ...notDeleted } }),
      prisma.invoice.count({
        where: {
          status: { in: ['SENT', 'ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
          dueDate: { lt: today },
          ...notDeleted,
        },
      }),
      prisma.subscription.count({
        where: {
          OR: [{ status: 'EXPIRED' }, { endDate: { lt: today } }],
          ...notDeleted,
        },
      }),
      prisma.contactMessage.count({ where: { status: 'NEW', ...notDeleted } }),
    ]);

  const alerts = [];

  if (pendingPayments > 0) {
    alerts.push({
      id: 'pending-payments',
      severity: 'warning' as const,
      title: `${pendingPayments} pending payment${pendingPayments === 1 ? '' : 's'}`,
      description: 'Some payment records require follow-up from the finance team.',
    });
  }

  if (overdueInvoices > 0) {
    alerts.push({
      id: 'overdue-invoices',
      severity: 'danger' as const,
      title: `${overdueInvoices} overdue invoice${overdueInvoices === 1 ? '' : 's'}`,
      description: 'Invoices past their due date need immediate review.',
    });
  }

  if (expiredSubscriptions > 0) {
    alerts.push({
      id: 'expired-subscriptions',
      severity: 'warning' as const,
      title: `${expiredSubscriptions} expired subscription${expiredSubscriptions === 1 ? '' : 's'}`,
      description: 'Students with expired plans may require renewal confirmation.',
    });
  }

  if (newContactMessages > 0) {
    alerts.push({
      id: 'new-contact-messages',
      severity: 'info' as const,
      title: `${newContactMessages} new contact message${newContactMessages === 1 ? '' : 's'}`,
      description: 'New direct messages are waiting in the admin notifications inbox.',
    });
  }

  if (!alerts.length) {
    alerts.push({
      id: 'all-clear',
      severity: 'success' as const,
      title: 'No urgent operational alerts',
      description: 'The current database does not show critical dashboard warnings.',
    });
  }

  return alerts;
}

export async function getAdminDashboard() {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();
  const monthStart = startOfMonthOffset(0);
  const previousMonthStart = startOfMonthOffset(-1);
  const previousMonthEnd = startOfMonthOffset(0);

  const [
    students,
    activeStudents,
    parents,
    coaches,
    programs,
    branches,
    activeSubscriptions,
    expiredSubscriptions,
    pendingPayments,
    todaySessions,
    attendanceToday,
    presentToday,
    monthRevenue,
    previousMonthRevenue,
    trialStudents,
    revenueByMonth,
    attendanceTrend,
    programDistribution,
    branchPerformance,
    recentActivities,
    alerts,
  ] = await Promise.all([
    prisma.student.count({ where: notDeleted }),
    prisma.student.count({ where: { status: 'ACTIVE', ...notDeleted } }),
    prisma.parent.count({ where: notDeleted }),
    prisma.coach.count({ where: notDeleted }),
    prisma.program.count({ where: notDeleted }),
    prisma.branch.count({ where: notDeleted }),
    prisma.subscription.count({ where: { status: 'ACTIVE', ...notDeleted } }),
    prisma.subscription.count({ where: { status: 'EXPIRED', ...notDeleted } }),
    prisma.payment.count({ where: { status: 'PENDING', ...notDeleted } }),
    prisma.scheduleSession.count({
      where: {
        ...notDeleted,
        startAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    prisma.attendanceRecord.count({
      where: {
        ...notDeleted,
        recordedAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    prisma.attendanceRecord.count({
      where: {
        ...notDeleted,
        status: { in: ['PRESENT', 'LATE'] },
        recordedAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    prisma.payment.aggregate({
      where: {
        status: 'PAID',
        paidAt: { gte: monthStart },
        ...notDeleted,
      },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: {
        status: 'PAID',
        paidAt: { gte: previousMonthStart, lt: previousMonthEnd },
        ...notDeleted,
      },
      _sum: { amount: true },
    }),
    prisma.student.count({ where: { status: 'TRIAL', ...notDeleted } }),
    buildRevenueByMonth(),
    buildAttendanceTrend(),
    buildProgramDistribution(),
    buildBranchPerformance(),
    buildRecentActivities(),
    buildAlerts(),
  ]);

  const currentMonthRevenue = Number(monthRevenue._sum.amount ?? 0);
  const lastMonthRevenue = Number(previousMonthRevenue._sum.amount ?? 0);
  const revenueChange = calculateChange(currentMonthRevenue, lastMonthRevenue);
  const attendanceRate = safeRate(presentToday, attendanceToday);
  const activeStudentRate = safeRate(activeStudents, students);
  const trialConversion = safeRate(activeSubscriptions, activeSubscriptions + trialStudents);

  return {
    kpis: [
      {
        id: 'total-students',
        titleKey: 'adminDashboard.kpis.totalStudents',
        value: formatNumber(students),
        change: `${activeStudentRate}% active`,
        trend: activeStudentRate >= 50 ? 'up' : 'down',
        descriptionKey: 'adminDashboard.kpis.totalStudentsDesc',
      },
      {
        id: 'active-students',
        titleKey: 'adminDashboard.kpis.activeStudents',
        value: formatNumber(activeStudents),
        change: `${parents} parents`,
        trend: 'neutral',
        descriptionKey: 'adminDashboard.kpis.activeStudentsDesc',
      },
      {
        id: 'monthly-revenue',
        titleKey: 'adminDashboard.kpis.monthlyRevenue',
        value: formatCurrency(currentMonthRevenue),
        change: signedPercent(revenueChange),
        trend: trendFromChange(revenueChange),
        descriptionKey: 'adminDashboard.kpis.monthlyRevenueDesc',
      },
      {
        id: 'pending-payments',
        titleKey: 'adminDashboard.kpis.pendingPayments',
        value: formatNumber(pendingPayments),
        change: `${expiredSubscriptions} expired`,
        trend: pendingPayments > 0 ? 'down' : 'up',
        descriptionKey: 'adminDashboard.kpis.pendingPaymentsDesc',
      },
      {
        id: 'attendance-rate',
        titleKey: 'adminDashboard.kpis.attendanceRate',
        value: `${attendanceRate}%`,
        change: `${attendanceToday} records today`,
        trend: attendanceRate >= 75 ? 'up' : 'down',
        descriptionKey: 'adminDashboard.kpis.attendanceRateDesc',
      },
      {
        id: 'trial-conversion',
        titleKey: 'adminDashboard.kpis.trialConversion',
        value: `${trialConversion}%`,
        change: `${activeSubscriptions} active subscriptions`,
        trend: trialConversion >= 50 ? 'up' : 'neutral',
        descriptionKey: 'adminDashboard.kpis.trialConversionDesc',
      },
      {
        id: 'coaches',
        titleKey: 'adminDashboard.kpis.coaches',
        value: formatNumber(coaches),
        change: `${programs} programs`,
        trend: 'neutral',
        descriptionKey: 'adminDashboard.kpis.coachesDesc',
      },
      {
        id: 'branches',
        titleKey: 'adminDashboard.kpis.branches',
        value: formatNumber(branches),
        change: `${todaySessions} sessions today`,
        trend: 'neutral',
        descriptionKey: 'adminDashboard.kpis.branchesDesc',
      },
    ],
    revenueByMonth,
    attendanceTrend,
    programDistribution,
    branchPerformance,
    recentActivities,
    alerts,
  };
}
