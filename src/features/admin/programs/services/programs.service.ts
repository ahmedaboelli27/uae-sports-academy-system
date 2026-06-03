import { ENDPOINTS } from '@/services/api/endpoints';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api/http';

import type {
  CreateProgramRequestDto,
  DeleteProgramResponseDto,
  ProgramDetailsDto,
  ProgramListItemDto,
  ProgramsFiltersDto,
  ProgramsListResponseDto,
  ProgramsSummaryDto,
  UpdateProgramRequestDto,
} from '../types/programs.dto';

interface BackendListResponse<T> {
  items?: T[];
  data?: T[];
}

interface BackendProgram {
  id: string;
  programCode: string;
  name: string;
  shortDescription?: string | null;
  description?: string | null;
  sportType?: string | null;
  level?: string | null;
  ageGroup?: string | null;
  status: string;
  enrollmentStatus?: string | null;
  minAge?: number | null;
  maxAge?: number | null;
  ageGroupMin?: number | null;
  ageGroupMax?: number | null;
  priceMonthly?: number | null;
  monthlyPrice?: number | null;
  currency?: string | null;
  capacity?: number | null;
  durationWeeks?: number | null;
  sessionsPerWeek?: number | null;
  sessionDurationMinutes?: number | null;
  objectives?: string[];
  requirements?: string[];
  coverImageUrl?: string | null;
  notes?: string | null;
  rating?: number | null;
  attendanceAverage?: number | null;
  createdAt: string;
  updatedAt: string;
  branches?: Array<{
    branch?: {
      id: string;
      name: string;
      city?: string | null;
      capacity?: number | null;
    };
  }>;
}

function extractItems<T>(response: BackendListResponse<T> | T[]) {
  if (Array.isArray(response)) return response;
  return response.items ?? response.data ?? [];
}

function unwrap<T>(response: T | { success?: boolean; data?: T }) {
  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    response.data !== undefined
  ) {
    return response.data;
  }

  return response as T;
}

function normalizeStatus(status: string): ProgramListItemDto['status'] {
  const value = status.toLowerCase();

  if (value === 'inactive') return 'inactive';
  if (value === 'archived') return 'archived';
  if (value === 'seasonal') return 'seasonal';

  return 'active';
}

function normalizeEnrollmentStatus(value?: string | null): ProgramListItemDto['enrollmentStatus'] {
  const normalized = String(value ?? 'open').toLowerCase();

  if (normalized === 'limited') return 'limited';
  if (normalized === 'full') return 'full';
  if (normalized === 'closed') return 'closed';

  return 'open';
}

function normalizeSportType(value?: string | null): ProgramListItemDto['sportType'] {
  const normalized = String(value ?? 'other').toLowerCase();

  if (normalized === 'football') return 'football';
  if (normalized === 'swimming') return 'swimming';
  if (normalized === 'basketball') return 'basketball';
  if (normalized === 'multi_sport') return 'multi_sport';
  if (normalized === 'fitness') return 'fitness';
  if (normalized === 'martial_arts') return 'martial_arts';
  if (normalized === 'tennis') return 'tennis';

  return 'other';
}

function normalizeLevel(value?: string | null): ProgramListItemDto['level'] {
  const normalized = String(value ?? 'beginner').toLowerCase();

  if (normalized === 'intermediate') return 'intermediate';
  if (normalized === 'advanced') return 'advanced';
  if (normalized === 'elite') return 'elite';
  if (normalized === 'all_levels') return 'all_levels';

  return 'beginner';
}

function normalizeAgeGroup(value?: string | null): ProgramListItemDto['ageGroup'] {
  const normalized = String(value ?? 'kids').toLowerCase();

  if (normalized === 'juniors') return 'juniors';
  if (normalized === 'teens') return 'teens';
  if (normalized === 'adults') return 'adults';
  if (normalized === 'all_ages') return 'all_ages';

  return 'kids';
}

function toListItem(program: BackendProgram): ProgramListItemDto {
  const branchesCount = program.branches?.length ?? 0;
  const capacity = program.capacity ?? 0;

  return {
    id: program.id,
    programCode: program.programCode,
    name: program.name,
    shortDescription: program.shortDescription ?? program.description ?? '',

    sportType: normalizeSportType(program.sportType),
    level: normalizeLevel(program.level),
    ageGroup: normalizeAgeGroup(program.ageGroup),

    status: normalizeStatus(program.status),
    enrollmentStatus: normalizeEnrollmentStatus(program.enrollmentStatus),

    minAge: program.minAge ?? program.ageGroupMin ?? 0,
    maxAge: program.maxAge ?? program.ageGroupMax ?? 0,

    branchesCount,
    coachesCount: 0,
    enrolledStudentsCount: 0,
    capacity,

    monthlyPrice: program.monthlyPrice ?? program.priceMonthly ?? 0,
    currency: 'AED',

    rating: program.rating ?? 0,
    attendanceAverage: program.attendanceAverage ?? 0,

    createdAt: program.createdAt,
    updatedAt: program.updatedAt,
  };
}

function toDetails(program: BackendProgram): ProgramDetailsDto {
  return {
    ...toListItem(program),

    description: program.description ?? '',
    objectives: program.objectives ?? [],
    requirements: program.requirements ?? [],

    durationWeeks: program.durationWeeks ?? 4,
    sessionsPerWeek: program.sessionsPerWeek ?? 2,
    sessionDurationMinutes: program.sessionDurationMinutes ?? 60,

    branches:
      program.branches?.map((item) => ({
        id: item.branch?.id ?? '',
        name: item.branch?.name ?? 'Unknown branch',
        city: item.branch?.city ?? '',
        capacity: item.branch?.capacity ?? 0,
        enrolledStudentsCount: 0,
      })) ?? [],

    coaches: [],
    schedule: [],

    pricing: [
      {
        id: `${program.id}-monthly`,
        cycle: 'monthly',
        price: program.monthlyPrice ?? program.priceMonthly ?? 0,
        currency: 'AED',
        sessionsCount: null,
        isRecommended: true,
      },
    ],

    performanceMetrics: [
      {
        id: `${program.id}-attendance`,
        title: 'Attendance Average',
        value: program.attendanceAverage ?? 0,
        suffix: '%',
        description: 'Average attendance across this program sessions.',
      },
      {
        id: `${program.id}-rating`,
        title: 'Program Rating',
        value: program.rating ?? 0,
        suffix: '/5',
        description: 'Average internal rating for this program.',
      },
    ],

    coverImageUrl: program.coverImageUrl ?? null,
    notes: program.notes ?? null,
  };
}

function getSummary(programs: ProgramListItemDto[]): ProgramsSummaryDto {
  const totalCapacity = programs.reduce((sum, program) => sum + program.capacity, 0);

  return {
    totalPrograms: programs.length,
    activePrograms: programs.filter((program) => program.status === 'active').length,
    draftPrograms: programs.filter((program) => program.status === 'draft').length,
    seasonalPrograms: programs.filter((program) => program.status === 'seasonal').length,
    openEnrollmentPrograms: programs.filter(
      (program) => program.enrollmentStatus === 'open',
    ).length,
    fullPrograms: programs.filter((program) => program.enrollmentStatus === 'full').length,
    totalEnrolledStudents: programs.reduce(
      (sum, program) => sum + program.enrolledStudentsCount,
      0,
    ),
    totalCapacity,
    averageAttendance:
      programs.length > 0
        ? Math.round(
            programs.reduce((sum, program) => sum + program.attendanceAverage, 0) /
              programs.length,
          )
        : 0,
    averageRating:
      programs.length > 0
        ? Number(
            (
              programs.reduce((sum, program) => sum + program.rating, 0) /
              programs.length
            ).toFixed(1),
          )
        : 0,
  };
}

function buildQuery(filters?: ProgramsFiltersDto) {
  const params = new URLSearchParams();

  if (filters?.search) params.set('search', filters.search);

  if (filters?.status && filters.status !== 'all') {
    params.set('status', filters.status.toUpperCase());
  }

  const query = params.toString();

  return query ? `?${query}` : '';
}

function toBackendCreatePayload(payload: CreateProgramRequestDto) {
  return {
    name: payload.name,
    shortDescription: payload.shortDescription,
    description: payload.description,
    sportType: payload.sportType,
    level: payload.level,
    ageGroup: payload.ageGroup,
    enrollmentStatus: payload.enrollmentStatus ?? 'open',
    status:
      payload.status === 'draft' || payload.status === 'seasonal' || payload.status === 'archived'
        ? 'ACTIVE'
        : (payload.status ?? 'active').toUpperCase(),
    minAge: payload.minAge,
    maxAge: payload.maxAge,
    ageGroupMin: payload.minAge,
    ageGroupMax: payload.maxAge,
    durationWeeks: payload.durationWeeks,
    sessionsPerWeek: payload.sessionsPerWeek,
    sessionDurationMinutes: payload.sessionDurationMinutes,
    monthlyPrice: payload.monthlyPrice,
    priceMonthly: payload.monthlyPrice,
    currency: payload.currency ?? 'AED',
    objectives: payload.objectives ?? [],
    requirements: payload.requirements ?? [],
    notes: payload.notes ?? null,
    coverImageUrl: payload.coverImageUrl ?? null,
    capacity: 20,
  };
}

function toBackendUpdatePayload(payload: UpdateProgramRequestDto) {
  return {
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.shortDescription !== undefined
      ? { shortDescription: payload.shortDescription }
      : {}),
    ...(payload.description !== undefined ? { description: payload.description } : {}),
    ...(payload.sportType !== undefined ? { sportType: payload.sportType } : {}),
    ...(payload.level !== undefined ? { level: payload.level } : {}),
    ...(payload.ageGroup !== undefined ? { ageGroup: payload.ageGroup } : {}),
    ...(payload.enrollmentStatus !== undefined
      ? { enrollmentStatus: payload.enrollmentStatus }
      : {}),
    ...(payload.status !== undefined
      ? {
          status:
            payload.status === 'draft' ||
            payload.status === 'seasonal' ||
            payload.status === 'archived'
              ? 'ACTIVE'
              : payload.status.toUpperCase(),
        }
      : {}),
    ...(payload.minAge !== undefined
      ? { minAge: payload.minAge, ageGroupMin: payload.minAge }
      : {}),
    ...(payload.maxAge !== undefined
      ? { maxAge: payload.maxAge, ageGroupMax: payload.maxAge }
      : {}),
    ...(payload.durationWeeks !== undefined
      ? { durationWeeks: payload.durationWeeks }
      : {}),
    ...(payload.sessionsPerWeek !== undefined
      ? { sessionsPerWeek: payload.sessionsPerWeek }
      : {}),
    ...(payload.sessionDurationMinutes !== undefined
      ? { sessionDurationMinutes: payload.sessionDurationMinutes }
      : {}),
    ...(payload.monthlyPrice !== undefined
      ? { monthlyPrice: payload.monthlyPrice, priceMonthly: payload.monthlyPrice }
      : {}),
    ...(payload.objectives !== undefined ? { objectives: payload.objectives } : {}),
    ...(payload.requirements !== undefined
      ? { requirements: payload.requirements }
      : {}),
    ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
    ...(payload.coverImageUrl !== undefined
      ? { coverImageUrl: payload.coverImageUrl }
      : {}),
    ...(payload.rating !== undefined ? { rating: payload.rating } : {}),
    ...(payload.attendanceAverage !== undefined
      ? { attendanceAverage: payload.attendanceAverage }
      : {}),
  };
}

export async function getProgramsList(
  filters?: ProgramsFiltersDto,
): Promise<ProgramsListResponseDto> {
  const response = await getJson<BackendListResponse<BackendProgram> | BackendProgram[]>(
    `${ENDPOINTS.admin.programs.list}${buildQuery(filters)}`,
  );

  const programs = extractItems(response).map(toListItem);

  return {
    summary: getSummary(programs),
    programs,
  };
}

export async function getProgramById(
  programId: string,
): Promise<ProgramDetailsDto | null> {
  const response = await getJson<BackendProgram | { data: BackendProgram }>(
    ENDPOINTS.admin.programs.detail(programId),
  );

  return toDetails(unwrap(response));
}

export async function createProgram(
  payload: CreateProgramRequestDto,
): Promise<ProgramDetailsDto> {
  const response = await postJson<
    BackendProgram | { data: BackendProgram },
    ReturnType<typeof toBackendCreatePayload>
  >(ENDPOINTS.admin.programs.list, toBackendCreatePayload(payload));

  return toDetails(unwrap(response));
}

export async function updateProgram(
  programId: string,
  payload: UpdateProgramRequestDto,
): Promise<ProgramDetailsDto | null> {
  const response = await patchJson<
    BackendProgram | { data: BackendProgram },
    ReturnType<typeof toBackendUpdatePayload>
  >(ENDPOINTS.admin.programs.detail(programId), toBackendUpdatePayload(payload));

  return toDetails(unwrap(response));
}

export async function deleteProgram(
  programId: string,
): Promise<DeleteProgramResponseDto> {
  return deleteJson<DeleteProgramResponseDto>(
    ENDPOINTS.admin.programs.detail(programId),
  );
}
