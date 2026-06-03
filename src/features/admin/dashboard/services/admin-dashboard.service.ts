import { ENDPOINTS } from '@/services/api/endpoints';
import { getJson } from '@/services/api/http';
import type { AdminDashboardDto } from '../types/admin-dashboard.dto';

const fallbackDashboard: AdminDashboardDto = {
  kpis: [
    {
      id: 'total-students',
      titleKey: 'adminDashboard.kpis.totalStudents',
      value: '0',
      change: '0% active',
      trend: 'neutral',
      descriptionKey: 'adminDashboard.kpis.totalStudentsDesc',
    },
    {
      id: 'active-students',
      titleKey: 'adminDashboard.kpis.activeStudents',
      value: '0',
      change: '0 parents',
      trend: 'neutral',
      descriptionKey: 'adminDashboard.kpis.activeStudentsDesc',
    },
    {
      id: 'monthly-revenue',
      titleKey: 'adminDashboard.kpis.monthlyRevenue',
      value: 'AED 0',
      change: '0%',
      trend: 'neutral',
      descriptionKey: 'adminDashboard.kpis.monthlyRevenueDesc',
    },
    {
      id: 'pending-payments',
      titleKey: 'adminDashboard.kpis.pendingPayments',
      value: '0',
      change: '0 expired',
      trend: 'neutral',
      descriptionKey: 'adminDashboard.kpis.pendingPaymentsDesc',
    },
    {
      id: 'attendance-rate',
      titleKey: 'adminDashboard.kpis.attendanceRate',
      value: '0%',
      change: '0 records today',
      trend: 'neutral',
      descriptionKey: 'adminDashboard.kpis.attendanceRateDesc',
    },
    {
      id: 'trial-conversion',
      titleKey: 'adminDashboard.kpis.trialConversion',
      value: '0%',
      change: '0 active subscriptions',
      trend: 'neutral',
      descriptionKey: 'adminDashboard.kpis.trialConversionDesc',
    },
  ],
  revenueByMonth: [],
  attendanceTrend: [],
  programDistribution: [],
  branchPerformance: [],
  recentActivities: [],
  alerts: [
    {
      id: 'dashboard-api-unavailable',
      severity: 'info',
      title: 'Dashboard API is not available',
      description:
        'Start the backend server and sign in as admin to load live KPI data.',
    },
  ],
};

export async function getAdminDashboardData(): Promise<AdminDashboardDto> {
  try {
    return await getJson<AdminDashboardDto>(ENDPOINTS.admin.dashboard);
  } catch {
    return fallbackDashboard;
  }
}
