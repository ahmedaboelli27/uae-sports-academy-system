import { ENDPOINTS } from '@/services/api/endpoints';
import { getJson } from '@/services/api/http';

import type { CoachAssignedPlayerDto } from '../types/coach.dto';

interface BackendSuccess<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface BackendCoachSession {
  id: string;
  startAt: string;
  endAt: string;
  capacity: number;
  studentsCount?: number;
  assignedPlayers?: number;
  status: string;
  notes?: string | null;
  branch?: {
    id: string;
    name?: string | null;
  } | null;
  program?: {
    id: string;
    name?: string | null;
    title?: string | null;
  } | null;
  coach?: {
    id: string;
    user?: {
      firstName?: string | null;
      lastName?: string | null;
    } | null;
  } | null;
  attendanceRecords?: Array<{
    id?: string;
    studentId: string;
    status?: string | null;
    notes?: string | null;
  }>;
}

interface BackendStudent {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender?: string | null;
  status: string;
  photoUrl?: string | null;
  skillLevel?: string | null;
  medicalNotes?: string | null;
  branch?: {
    id: string;
    name?: string | null;
    branchName?: string | null;
  } | null;
  program?: {
    id: string;
    name?: string | null;
    title?: string | null;
  } | null;
  parent?: {
    user?: {
      firstName?: string | null;
      lastName?: string | null;
    } | null;
  } | null;
  attendanceRecords?: Array<{
    id?: string;
    studentId: string;
    status?: string | null;
    notes?: string | null;
  }>;
}


export interface CoachDashboardDto {
  coachId: string;
  totalAssignedPlayers: number;
  averageAttendance: number;
  activePlayers: number;
  followUpPlayers: number;
}

interface CoachDashboardResponse {
  coachId: string;
  totalAssignedPlayers: number;
  averageAttendance: number;
  activePlayers: number;
  followUpPlayers: number;
}

interface CoachStudentsResponse {

  coach: unknown;
  students: BackendStudent[];
}

function unwrap<T>(response: T | BackendSuccess<T>): T {
  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    'success' in response
  ) {
    return (response as BackendSuccess<T>).data;
  }

  return response as T;
}

function calculateAge(dateOfBirth?: string | null) {
  if (!dateOfBirth) return 0;

  const birthDate = new Date(dateOfBirth);

  if (Number.isNaN(birthDate.getTime())) return 0;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return Math.max(age, 0);
}

function getFullName(student: BackendStudent) {
  return `${student.firstName ?? ''} ${student.lastName ?? ''}`.trim();
}

function getParentName(student: BackendStudent) {
  return `${student.parent?.user?.firstName ?? ''} ${student.parent?.user?.lastName ?? ''}`.trim() || 'No parent assigned';
}

function normalizeLevel(value?: string | null) {
  const normalized = String(value ?? 'beginner').toLowerCase();

  if (normalized.includes('advanced')) return 'Advanced';
  if (normalized.includes('intermediate')) return 'Intermediate';

  return 'Beginner';
}

function normalizeStatus(status?: string | null): CoachAssignedPlayerDto['status'] {
  const value = String(status ?? '').toLowerCase();

  if (value === 'inactive') return 'inactive';
  if (value === 'excellent') return 'excellent';
  if (value.includes('follow')) return 'needsFollowUp';

  return 'active';
}

function getProgramName(student: BackendStudent) {
  return student.program?.name ?? student.program?.title ?? 'No program';
}

function getBranchName(student: BackendStudent) {
  return student.branch?.name ?? student.branch?.branchName ?? 'No branch';
}

function getAttendanceRate(student: BackendStudent) {
  const records = student.attendanceRecords ?? [];

  if (!records.length) return 0;

  const present = records.filter((record) => {
    const status = String(record.status ?? '').toLowerCase();
    return status === 'present' || status === 'completed';
  }).length;

  return Math.round((present / records.length) * 100);
}

function mapStudentToAssignedPlayer(student: BackendStudent): CoachAssignedPlayerDto {
  const attendanceRate = getAttendanceRate(student);
  const progressScore = attendanceRate ? Math.max(50, attendanceRate - 8) : 0;
  const skillScore = attendanceRate ? Math.max(50, attendanceRate - 5) : 0;

  return {
    id: student.id,
    assignedCoachIds: [],
    name: getFullName(student),
    age: calculateAge(student.dateOfBirth),
    program: getProgramName(student),
    group: getProgramName(student),
    branch: getBranchName(student),
    level: normalizeLevel(student.skillLevel),
    status: normalizeStatus(student.status),
    parentName: getParentName(student),
    attendanceRate,
    progressScore,
    skillScore,
    sessionsAttended: Math.round(((student.attendanceRecords ?? []).length * attendanceRate) / 100),
    totalSessions: (student.attendanceRecords ?? []).length,
    lastSession: 'Not recorded yet',
    nextSession: 'Not scheduled yet',
    latestNote: student.medicalNotes || 'No notes recorded yet.',
    coachRecommendation: 'Review progress and add coach recommendation.',
    strengths: [],
    improvementAreas: [],
    skills: [
      {
        name: 'Attendance',
        score: attendanceRate,
        status: attendanceRate >= 85 ? 'excellent' : attendanceRate >= 65 ? 'good' : 'needsWork',
      },
      {
        name: 'Progress',
        score: progressScore,
        status: progressScore >= 85 ? 'excellent' : progressScore >= 65 ? 'good' : 'needsWork',
      },
      {
        name: 'Skills',
        score: skillScore,
        status: skillScore >= 85 ? 'excellent' : skillScore >= 65 ? 'good' : 'needsWork',
      },
    ],
  };
}

export async function getCoachAssignedStudents(): Promise<CoachAssignedPlayerDto[]> {
  const response = await getJson<BackendSuccess<CoachStudentsResponse> | CoachStudentsResponse>(
    ENDPOINTS.coachPortal.students,
  );

  const data = unwrap(response);

  return data.students.map(mapStudentToAssignedPlayer);
}

export function searchCoachAssignedStudents(
  students: CoachAssignedPlayerDto[],
  searchTerm: string,
) {
  const value = searchTerm.trim().toLowerCase();

  if (!value) return students;

  return students.filter((student) => {
    return [
      student.name,
      student.parentName,
      student.program,
      student.group,
      student.branch,
      student.level,
      student.latestNote,
    ]
      .join(' ')
      .toLowerCase()
      .includes(value);
  });
}


export async function getCoachStudentById(
  studentId: string,
): Promise<CoachAssignedPlayerDto> {
  const response = await getJson<BackendSuccess<BackendStudent> | BackendStudent>(
    `${ENDPOINTS.coachPortal.students}/${studentId}`,
  );

  const student = unwrap(response);

  return mapStudentToAssignedPlayer(student);
}


export async function getCoachDashboard() {
  return getJson<
    BackendSuccess<CoachDashboardResponse> | CoachDashboardResponse
  >('/coach/dashboard').then(unwrap);
}


function formatTimeRange(startAt: string) {
  const date = new Date(startAt);

  if (Number.isNaN(date.getTime())) return 'Not scheduled';

  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(startAt: string, endAt: string) {
  const start = new Date(startAt);
  const end = new Date(endAt);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Not specified';
  }

  const minutes = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));

  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function normalizeSessionStatus(status?: string | null): import('../types/coach.dto').CoachSessionStatus {
  const value = String(status ?? '').toLowerCase();

  if (value === 'completed') return 'completed';
  if (value === 'cancelled') return 'cancelled';
  if (value === 'in_progress') return 'inProgress';
  if (value === 'attendance_pending') return 'attendancePending';

  return 'scheduled';
}

function mapSessionToCoachSession(session: BackendCoachSession): import('../types/coach.dto').CoachSessionDto {
  const attendanceRecords = session.attendanceRecords ?? [];
  const programName = session.program?.name ?? session.program?.title ?? 'Training Session';
  const branchName = session.branch?.name ?? 'Main Branch';
  const registeredStudents = Number(
    session.studentsCount ?? session.assignedPlayers ?? 0,
  );

  return {
    id: session.id,
    assignedCoachIds: session.coach?.id ? [session.coach.id] : [],
    startAt: session.startAt,
    endAt: session.endAt,
    sessionDate: session.startAt,
    title: programName,
    program: programName,
    branch: branchName,
    court: branchName,
    time: formatTimeRange(session.startAt),
    duration: formatDuration(session.startAt, session.endAt),
    level: 'All Levels',
    status: normalizeSessionStatus(session.status),
    assignedPlayers: registeredStudents,
    attendanceMarked: attendanceRecords.filter((record) => ['present', 'completed'].includes(String(record.status ?? '').toLowerCase())).length,
    capacity: session.capacity,
    attendanceRecords: attendanceRecords.map((record) => ({
      id: record.id,
      studentId: record.studentId,
      status: record.status,
      notes: record.notes ?? null,
    })),
  };
}

export async function getCoachSessions() {
  const response = await getJson<BackendSuccess<BackendCoachSession[]> | BackendCoachSession[]>(
    ENDPOINTS.coachPortal.sessions,
  );

  const sessions = unwrap(response);

  return sessions.map(mapSessionToCoachSession);
}

export async function getCoachSessionById(sessionId: string) {
  const response = await getJson<BackendSuccess<BackendCoachSession> | BackendCoachSession>(
    ENDPOINTS.coachPortal.sessionDetails(sessionId),
  );

  const session = unwrap(response);

  return mapSessionToCoachSession(session);
}
