import { ENDPOINTS } from '@/services/api/endpoints';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api/http';

import type {
  CreateStudentRequestDto,
  DeleteStudentResponseDto,
  FilterOptionDto,
  StudentDetailsDto,
  StudentListItemDto,
  StudentsFiltersDto,
  StudentsListResponseDto,
  StudentsSummaryDto,
  UpdateStudentRequestDto,
} from '../types/students.dto';

interface BackendListResponse<T> {
  items?: T[];
  data?: T[];
  meta?: unknown;
}

interface BackendStudent {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE' | 'male' | 'female' | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'ARCHIVED' | 'active' | 'inactive' | 'suspended' | 'archived';
  medicalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  parentId: string;
  branchId: string | null;
  programId: string | null;
  parent?: {
    id: string;
    parentCode?: string;
    user?: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string | null;
    };
  } | null;
  branch?: {
    id: string;
    name?: string;
    branchName?: string;
  } | null;
  program?: {
    id: string;
    name?: string;
    title?: string;
  } | null;
  photoUrl?: string | null;
  coachId?: string | null;
  skillLevel?: string | null;
  coach?: {
    id: string;
    coachCode?: string | null;
    user?: {
      firstName?: string | null;
      lastName?: string | null;
    } | null;
  } | null;

}

function calculateAge(dateOfBirth: string): number {
  const birthDate = new Date(dateOfBirth);
  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return Number.isFinite(age) ? age : 0;
}

function normalizeStatus(status: BackendStudent['status']) {
  return String(status).toLowerCase() as StudentListItemDto['status'];
}

function normalizeGender(gender: BackendStudent['gender']) {
  return String(gender ?? 'male').toLowerCase() as StudentListItemDto['gender'];
}

function getFullName(firstName?: string, lastName?: string) {
  return `${firstName ?? ''} ${lastName ?? ''}`.trim();
}

function toStudentListItem(student: BackendStudent): StudentListItemDto {
  const parentName =
    getFullName(student.parent?.user?.firstName, student.parent?.user?.lastName) ||
    student.parent?.parentCode ||
    'Unknown parent';

  const fullName = getFullName(student.firstName, student.lastName);

  return {
    id: student.id,
    studentCode: student.studentCode,
    fullName,
    age: calculateAge(student.dateOfBirth),
    gender: normalizeGender(student.gender),

    parentId: student.parentId,
    parentName,
    parentPhone: student.parent?.user?.phone ?? '',
    parentEmail: student.parent?.user?.email ?? '',

    programId: student.programId ?? '',
    programName: student.program?.name ?? student.program?.title ?? 'No program',

    branchId: student.branchId ?? '',
    branchName: student.branch?.name ?? student.branch?.branchName ?? 'No branch',

    coachId: student.coachId ?? '',
    coachName: student.coach?.user
      ? `${student.coach.user.firstName ?? ''} ${student.coach.user.lastName ?? ''}`.trim() || student.coach.coachCode || 'Not assigned'
      : 'Not assigned',

    skillLevel: (student.skillLevel ?? 'beginner') as StudentListItemDto['skillLevel'],

    status: normalizeStatus(student.status),
    paymentStatus: 'pending',
    subscriptionStatus: 'not_started',

    subscriptionStartDate: '',
    subscriptionEndDate: '',

    attendanceRate: 0,
    lastAttendanceDate: null,

    medicalNotes: student.medicalNotes,

    photoUrl: student.photoUrl ?? null,

    createdAt: student.createdAt,
    updatedAt: student.updatedAt,
  };
}

function toStudentDetails(student: BackendStudent): StudentDetailsDto {
  return {
    ...toStudentListItem(student),
    dateOfBirth: student.dateOfBirth,

    emergencyContactName: null,
    emergencyContactPhone: null,

    allergies: null,
    injuries: null,

    preferredTrainingDays: [],
    preferredTrainingTime: null,

    documents: [],
    recentAttendance: [],
    progressNotes: [],
    paymentHistory: [],
  };
}

function getStudentsSummary(students: StudentListItemDto[]): StudentsSummaryDto {
  return {
    totalStudents: students.length,
    activeStudents: students.filter((student) => student.status === 'active').length,
    inactiveStudents: students.filter((student) => student.status === 'inactive').length,
    pendingPayments: students.filter((student) => student.paymentStatus === 'pending').length,
    overduePayments: students.filter((student) => student.paymentStatus === 'overdue').length,
    expiredSubscriptions: students.filter(
      (student) => student.subscriptionStatus === 'expired',
    ).length,
    expiringSoonSubscriptions: students.filter(
      (student) => student.subscriptionStatus === 'expiring_soon',
    ).length,
  };
}

function uniqueOptions(
  students: StudentListItemDto[],
  idKey: 'programId' | 'branchId' | 'coachId',
  labelKey: 'programName' | 'branchName' | 'coachName',
): FilterOptionDto[] {
  const map = new Map<string, string>();

  students.forEach((student) => {
    const value = student[idKey];
    const label = student[labelKey];

    if (value && label) {
      map.set(value, label);
    }
  });

  return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
}

function buildQuery(filters?: StudentsFiltersDto) {
  const params = new URLSearchParams();

  if (filters?.search) params.set('search', filters.search);
  if (filters?.programId && filters.programId !== 'all') {
    params.set('programId', filters.programId);
  }
  if (filters?.branchId && filters.branchId !== 'all') {
    params.set('branchId', filters.branchId);
  }
  if (filters?.status && filters.status !== 'all') {
    params.set('status', filters.status.toUpperCase());
  }

  const query = params.toString();

  return query ? `?${query}` : '';
}

function splitFullName(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts.shift() ?? '';
  const lastName = parts.join(' ') || firstName;

  return { firstName, lastName };
}

function toBackendCreatePayload(payload: CreateStudentRequestDto) {
  const { firstName, lastName } = splitFullName(payload.fullName);

  return {
    firstName,
    lastName,
    parentId: payload.parentId,
    branchId: payload.branchId,
    programId: payload.programId,
    coachId: payload.coachId ?? null,
    skillLevel: payload.skillLevel ?? 'beginner',
    dateOfBirth: payload.dateOfBirth,
    gender: payload.gender.toUpperCase(),
    status: 'ACTIVE',
    medicalNotes: payload.medicalNotes ?? null,
  };
}

function toBackendUpdatePayload(payload: UpdateStudentRequestDto) {
  const namePayload = payload.fullName ? splitFullName(payload.fullName) : {};

  return {
    ...namePayload,
    ...(payload.parentId !== undefined ? { parentId: payload.parentId } : {}),
    ...(payload.parentName !== undefined ? { parentName: payload.parentName } : {}),
    ...(payload.parentPhone !== undefined ? { parentPhone: payload.parentPhone } : {}),
    ...(payload.parentEmail !== undefined ? { parentEmail: payload.parentEmail } : {}),
    ...(payload.branchId !== undefined ? { branchId: payload.branchId } : {}),
    ...(payload.programId !== undefined ? { programId: payload.programId } : {}),
    ...(payload.coachId !== undefined ? { coachId: payload.coachId || null } : {}),
    ...(payload.skillLevel !== undefined ? { skillLevel: payload.skillLevel } : {}),
    ...(payload.dateOfBirth !== undefined ? { dateOfBirth: payload.dateOfBirth } : {}),
    ...(payload.gender !== undefined ? { gender: payload.gender.toUpperCase() } : {}),
    ...(payload.status !== undefined ? { status: payload.status.toUpperCase() } : {}),
    ...(payload.medicalNotes !== undefined
      ? { medicalNotes: payload.medicalNotes ?? null }
      : {}),
  };
}

function extractItems<T>(response: BackendListResponse<T> | T[]) {
  if (Array.isArray(response)) return response;
  return response.items ?? response.data ?? [];
}

export async function getStudentsList(
  filters?: StudentsFiltersDto,
): Promise<StudentsListResponseDto> {
  const response = await getJson<BackendListResponse<BackendStudent> | BackendStudent[]>(
    `${ENDPOINTS.admin.students.list}${buildQuery(filters)}`
  );

  const students = extractItems(response).map(toStudentListItem);

  return {
    summary: getStudentsSummary(students),
    students,
    filters: {
      programs: uniqueOptions(students, 'programId', 'programName'),
      branches: uniqueOptions(students, 'branchId', 'branchName'),
      coaches: uniqueOptions(students, 'coachId', 'coachName'),
    },
  };
}

export async function getStudentById(
  studentId: string,
): Promise<StudentDetailsDto | null> {
  const student = await getJson<BackendStudent>(ENDPOINTS.admin.students.detail(studentId));
  return toStudentDetails(student);
}

export async function createStudent(
  payload: CreateStudentRequestDto,
): Promise<StudentDetailsDto> {
  const student = await postJson<BackendStudent, ReturnType<typeof toBackendCreatePayload>>(
    ENDPOINTS.admin.students.list,
    toBackendCreatePayload(payload),
  );

  return toStudentDetails(student);
}

export async function updateStudent(
  studentId: string,
  payload: UpdateStudentRequestDto,
): Promise<StudentDetailsDto> {
  const student = await patchJson<BackendStudent, ReturnType<typeof toBackendUpdatePayload>>(
    ENDPOINTS.admin.students.detail(studentId),
    toBackendUpdatePayload(payload),
  );

  return toStudentDetails(student);
}

export async function deleteStudent(
  studentId: string,
): Promise<DeleteStudentResponseDto> {
  return deleteJson<DeleteStudentResponseDto>(
    ENDPOINTS.admin.students.detail(studentId),
  );
}