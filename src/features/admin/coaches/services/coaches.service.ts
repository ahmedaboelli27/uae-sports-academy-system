import { ENDPOINTS } from "@/services/api/endpoints";
import { deleteJson, getJson, patchJson, postJson } from "@/services/api/http";

import type {
  CoachDetailsDto,
  CoachListItemDto,
  CoachesFiltersDto,
  CoachesListResponseDto,
  CoachesSummaryDto,
  CreateCoachRequestDto,
  DeleteCoachResponseDto,
  UpdateCoachRequestDto,
} from "../types/coaches.dto";

interface BackendListResponse<T> {
  items?: T[];
  data?: T[];
}

interface BackendCoach {
  id: string;
  coachCode: string;
  status: string;
  bio?: string | null;
  specialties?: string[];
  licenseNumber?: string | null;
  nationality?: string | null;
  dateOfBirth?: string | null;
  experienceYears?: number | null;
  gender?: string | null;
  skillLevel?: string | null;
  employmentType?: string | null;
  availabilityStatus?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  languages?: string[];
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    phone?: string | null;
    avatarUrl?: string | null;
  } | null;
  branchAssignments?: Array<{
    branch?: {
      id: string;
      name?: string | null;
      city?: string | null;
    } | null;
  }>;
  programAssignments?: Array<{
    program?: {
      id: string;
      name?: string | null;
    } | null;
  }>;
}

function extractItems<T>(response: BackendListResponse<T> | T[]) {
  if (Array.isArray(response)) return response;
  return response.items ?? response.data ?? [];
}

function unwrap<T>(response: T | { success?: boolean; data?: T }) {
  if (
    typeof response === "object" &&
    response !== null &&
    "data" in response &&
    response.data !== undefined
  ) {
    return response.data;
  }

  return response as T;
}

function fullName(coach: BackendCoach) {
  const name = `${coach.user?.firstName ?? ""} ${coach.user?.lastName ?? ""}`.trim();
  return name || coach.coachCode;
}

function normalizeStatus(status: string): CoachListItemDto["status"] {
  const value = String(status).toLowerCase();

  if (value === "inactive") return "inactive";
  if (value === "on_leave") return "on_leave";
  if (value === "suspended") return "suspended";
  if (value === "archived") return "archived";

  return "active";
}

function firstBranch(coach: BackendCoach) {
  return coach.branchAssignments?.[0]?.branch ?? null;
}

function firstSpecialty(coach: BackendCoach): CoachListItemDto["sportSpecialty"] {
  const value = String(coach.specialties?.[0] ?? "other").toLowerCase();

  if (value === "football") return "football";
  if (value === "swimming") return "swimming";
  if (value === "basketball") return "basketball";
  if (value === "multi_sport") return "multi_sport";
  if (value === "fitness") return "fitness";
  if (value === "martial_arts") return "martial_arts";
  if (value === "tennis") return "tennis";

  return "other";
}

function toListItem(coach: BackendCoach): CoachListItemDto {
  const branch = firstBranch(coach);

  return {
    id: coach.id,
    coachCode: coach.coachCode,
    fullName: fullName(coach),
    gender: (coach.gender ?? "male") as CoachListItemDto["gender"],

    phone: coach.user?.phone ?? "",
    email: coach.user?.email ?? "",
    avatarUrl: coach.user?.avatarUrl ?? null,

    sportSpecialty: firstSpecialty(coach),
    skillLevel: (coach.skillLevel ?? "mid_level") as CoachListItemDto["skillLevel"],
    employmentType: (coach.employmentType ?? "full_time") as CoachListItemDto["employmentType"],

    branchId: branch?.id ?? "",
    branchName: branch?.name ?? "No branch",

    status: normalizeStatus(coach.status),
    availabilityStatus: (coach.availabilityStatus ?? (normalizeStatus(coach.status) === "active" ? "available" : "unavailable")) as CoachListItemDto["availabilityStatus"],

    assignedStudentsCount: 0,
    activeProgramsCount: coach.programAssignments?.length ?? 0,
    weeklySessionsCount: 0,

    rating: 0,
    attendanceCompletionRate: 0,

    joinedAt: coach.createdAt,
    lastSessionDate: null,

    createdAt: coach.createdAt,
    updatedAt: coach.updatedAt,
  };
}

function toDetails(coach: BackendCoach): CoachDetailsDto {
  return {
    ...toListItem(coach),

    nationality: coach.nationality ?? null,
    dateOfBirth: coach.dateOfBirth ?? null,

    address: coach.address ?? null,
    emergencyContactName: coach.emergencyContactName ?? null,
    emergencyContactPhone: coach.emergencyContactPhone ?? null,

    bio: coach.bio ?? null,
    experienceYears: coach.experienceYears ?? 0,

    languages: coach.languages ?? [],
    specialties: coach.specialties ?? [],

    assignedStudents: [],
    upcomingSessions: [],
    recentSessions: [],
    certifications: [],
    performanceMetrics: [
      {
        id: `${coach.id}-programs`,
        title: "Active Programs",
        value: coach.programAssignments?.length ?? 0,
        suffix: "",
        description: "Programs currently assigned to this coach.",
      },
    ],

    notes: coach.notes ?? null,
  };
}

function getSummary(coaches: CoachListItemDto[]): CoachesSummaryDto {
  return {
    totalCoaches: coaches.length,
    activeCoaches: coaches.filter((coach) => coach.status === "active").length,
    availableCoaches: coaches.filter(
      (coach) => coach.availabilityStatus === "available",
    ).length,
    onLeaveCoaches: coaches.filter((coach) => coach.status === "on_leave").length,
    suspendedCoaches: coaches.filter((coach) => coach.status === "suspended").length,
    totalAssignedStudents: coaches.reduce(
      (sum, coach) => sum + coach.assignedStudentsCount,
      0,
    ),
    averageRating:
      coaches.length > 0
        ? Number(
            (
              coaches.reduce((sum, coach) => sum + coach.rating, 0) / coaches.length
            ).toFixed(1),
          )
        : 0,
    averageAttendanceCompletionRate:
      coaches.length > 0
        ? Math.round(
            coaches.reduce(
              (sum, coach) => sum + coach.attendanceCompletionRate,
              0,
            ) / coaches.length,
          )
        : 0,
  };
}

function buildQuery(filters?: CoachesFiltersDto) {
  const params = new URLSearchParams();

  if (filters?.search) params.set("search", filters.search);

  if (filters?.status && filters.status !== "all") {
    params.set("status", filters.status.toUpperCase());
  }

  if (filters?.branchId && filters.branchId !== "all") {
    params.set("branchId", filters.branchId);
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

function toBackendCreatePayload(payload: CreateCoachRequestDto) {
  return {
    fullName: payload.fullName,
    phone: payload.phone,
    email: payload.email,
    status: payload.status ? payload.status.toUpperCase() : "ACTIVE",
    bio: payload.bio ?? null,
    nationality: payload.nationality ?? null,
    experienceYears: payload.experienceYears ?? 0,
    specialties: payload.specialties ?? [],
    branchIds: payload.branchId ? [payload.branchId] : [],
  };
}

function toBackendUpdatePayload(payload: UpdateCoachRequestDto) {
  return {
    ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    ...(payload.email !== undefined ? { email: payload.email } : {}),
    ...(payload.avatarUrl !== undefined ? { avatarUrl: payload.avatarUrl } : {}),
    ...(payload.status !== undefined ? { status: payload.status.toUpperCase() } : {}),
    ...(payload.bio !== undefined ? { bio: payload.bio ?? null } : {}),
    ...(payload.nationality !== undefined ? { nationality: payload.nationality ?? null } : {}),
    ...(payload.dateOfBirth !== undefined ? { dateOfBirth: payload.dateOfBirth ?? null } : {}),
    ...(payload.availabilityStatus !== undefined ? { availabilityStatus: payload.availabilityStatus } : {}),
    ...(payload.gender !== undefined ? { gender: payload.gender } : {}),
    ...(payload.skillLevel !== undefined ? { skillLevel: payload.skillLevel } : {}),
    ...(payload.employmentType !== undefined ? { employmentType: payload.employmentType } : {}),
    ...(payload.address !== undefined ? { address: payload.address ?? null } : {}),
    ...(payload.emergencyContactName !== undefined ? { emergencyContactName: payload.emergencyContactName ?? null } : {}),
    ...(payload.emergencyContactPhone !== undefined ? { emergencyContactPhone: payload.emergencyContactPhone ?? null } : {}),
    ...(payload.experienceYears !== undefined ? { experienceYears: payload.experienceYears } : {}),
    ...(payload.languages !== undefined ? { languages: payload.languages } : {}),
    ...(payload.notes !== undefined ? { notes: payload.notes ?? null } : {}),
    ...(payload.dateOfBirth !== undefined ? { dateOfBirth: payload.dateOfBirth ?? null } : {}),
    ...(payload.experienceYears !== undefined ? { experienceYears: payload.experienceYears } : {}),
    ...(payload.specialties !== undefined ? { specialties: payload.specialties } : {}),
    ...(payload.branchId !== undefined
      ? { branchIds: payload.branchId ? [payload.branchId] : [] }
      : {}),
  };
}

export async function getCoachesList(
  filters?: CoachesFiltersDto,
): Promise<CoachesListResponseDto> {
  const response = await getJson<BackendListResponse<BackendCoach> | BackendCoach[]>(
    `${ENDPOINTS.admin.coaches.list}${buildQuery(filters)}`,
  );

  const coaches = extractItems(response).map(toListItem);

  return {
    summary: getSummary(coaches),
    coaches,
    filters: {
      branches: Array.from(
        new Map(
          coaches
            .filter((coach) => coach.branchId && coach.branchName)
            .map((coach) => [coach.branchId, coach.branchName]),
        ),
      ).map(([value, label]) => ({ value, label })),
    },
  };
}

export async function getCoachById(
  coachId: string,
): Promise<CoachDetailsDto | null> {
  const response = await getJson<BackendCoach | { data: BackendCoach }>(
    ENDPOINTS.admin.coaches.detail(coachId),
  );

  return toDetails(unwrap(response));
}

export async function createCoach(
  payload: CreateCoachRequestDto,
): Promise<CoachDetailsDto> {
  const response = await postJson<
    BackendCoach | { data: BackendCoach },
    ReturnType<typeof toBackendCreatePayload>
  >(ENDPOINTS.admin.coaches.list, toBackendCreatePayload(payload));

  return toDetails(unwrap(response));
}

export async function updateCoach(
  coachId: string,
  payload: UpdateCoachRequestDto,
): Promise<CoachDetailsDto | null> {
  const response = await patchJson<
    BackendCoach | { data: BackendCoach },
    ReturnType<typeof toBackendUpdatePayload>
  >(ENDPOINTS.admin.coaches.detail(coachId), toBackendUpdatePayload(payload));

  return toDetails(unwrap(response));
}

export async function deleteCoach(
  coachId: string,
): Promise<DeleteCoachResponseDto> {
  return deleteJson<DeleteCoachResponseDto>(
    ENDPOINTS.admin.coaches.detail(coachId),
  );
}
