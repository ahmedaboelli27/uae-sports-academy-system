import { ENDPOINTS } from '@/services/api/endpoints';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api/http';

import type {
    CreateScheduleSessionRequestDto,
    DeleteScheduleSessionResponseDto,
    ScheduleDetailsDto,
    ScheduleFiltersDto,
    ScheduleListItemDto,
    ScheduleListResponseDto,
    ScheduleSummaryDto,
    ScheduleAttendanceStatus,
    ScheduleDayOfWeek,
    ScheduleSessionStatus,
    ScheduleSportType,
    UpdateScheduleSessionRequestDto,
} from '../types/schedule.dto';






function filterScheduleSessions<T extends ScheduleListItemDto & { description?: string | null }>(
    sessions: T[],
    filters?: ScheduleFiltersDto,
): T[] {
    if (!filters) return sessions;

    return sessions.filter((session) => {
        const searchValue = filters.search?.trim().toLowerCase();

        const matchesSearch =
            !searchValue ||
            session.title.toLowerCase().includes(searchValue) ||
            session.sessionCode.toLowerCase().includes(searchValue) ||
            session.branchName.toLowerCase().includes(searchValue) ||
            session.programName.toLowerCase().includes(searchValue) ||
            session.coachName.toLowerCase().includes(searchValue) ||
            session.facilityName.toLowerCase().includes(searchValue) ||
            session.description?.toLowerCase().includes(searchValue);

        const matchesStatus =
            !filters.status ||
            filters.status === 'all' ||
            session.status === filters.status;

        const matchesSessionType =
            !filters.sessionType ||
            filters.sessionType === 'all' ||
            session.sessionType === filters.sessionType;

        const matchesSport =
            !filters.sportType ||
            filters.sportType === 'all' ||
            session.sportType === filters.sportType;

        const matchesAttendance =
            !filters.attendanceStatus ||
            filters.attendanceStatus === 'all' ||
            session.attendanceStatus === filters.attendanceStatus;

        const matchesBranch =
            !filters.branchId ||
            filters.branchId === 'all' ||
            session.branchId === filters.branchId;

        const matchesProgram =
            !filters.programId ||
            filters.programId === 'all' ||
            session.programId === filters.programId;

        const matchesCoach =
            !filters.coachId ||
            filters.coachId === 'all' ||
            session.coachId === filters.coachId;

        const matchesDateFrom =
            !filters.dateFrom || session.date >= filters.dateFrom;

        const matchesDateTo = !filters.dateTo || session.date <= filters.dateTo;

        return (
            matchesSearch &&
            matchesStatus &&
            matchesSessionType &&
            matchesSport &&
            matchesAttendance &&
            matchesBranch &&
            matchesProgram &&
            matchesCoach &&
            matchesDateFrom &&
            matchesDateTo
        );
    });
}








interface BackendPaginatedResponse<T> {
    data?: T[];
    items?: T[];
    meta?: unknown;
}

interface BackendSuccess<T> {
    success?: boolean;
    data?: T;
    message?: string;
}

interface BackendScheduleSession {
    id: string;
    branchId: string;
    programId: string;
    coachId: string;
    startAt: string;
    endAt: string;
    capacity: number;
    status: string;
    notes?: string | null;
    createdAt: string;
    updatedAt: string;
    branchName?: string;
    programName?: string;
    coachName?: string;
    studentsCount?: number;
    sportType?: string;
    level?: string;
    branch?: {
        id: string;
        name?: string | null;
        city?: string | null;
        area?: string | null;
    } | null;
    program?: {
        id: string;
        name?: string | null;
        programCode?: string | null;
        sportType?: string | null;
    } | null;
    coach?: {
        id: string;
        coachCode?: string | null;
        user?: {
            firstName?: string | null;
            lastName?: string | null;
        } | null;
    } | null;
    attendanceRecords?: Array<{
        id: string;
        studentId: string;
        status?: string | null;
        student?: {
            id: string;
            studentCode?: string | null;
            firstName?: string | null;
            lastName?: string | null;
            dateOfBirth?: string | null;
        } | null;
    }>;
}

function unwrapBackend<T>(response: BackendSuccess<T> | T): T {
    if (
        typeof response === 'object' &&
        response !== null &&
        'data' in response &&
        (response as BackendSuccess<T>).data !== undefined
    ) {
        return (response as BackendSuccess<T>).data as T;
    }

    return response as T;
}

function extractBackendItems<T>(response: BackendPaginatedResponse<T> | T[]) {
    if (Array.isArray(response)) return response;
    return response.items ?? response.data ?? [];
}

function normalizeBackendStatus(status?: string | null): ScheduleSessionStatus {
    const value = String(status ?? '').toLowerCase();

    if (value === 'in_progress') return 'in_progress' as ScheduleSessionStatus;
    if (value === 'completed') return 'completed';
    if (value === 'cancelled') return 'cancelled';
    if (value === 'postponed') return 'postponed';

    return 'scheduled';
}

function normalizeBackendSportType(value?: string | null): ScheduleSportType {
    const normalized = String(value ?? 'other').toLowerCase();

    if (normalized === 'football') return 'football';
    if (normalized === 'swimming') return 'swimming';
    if (normalized === 'basketball') return 'basketball';
    if (normalized === 'fitness') return 'fitness';
    if (normalized === 'martial_arts') return 'martial_arts';
    if (normalized === 'tennis') return 'tennis';
    if (normalized === 'multi_sport') return 'multi_sport';

    return 'other';
}

function toDateInput(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toISOString().slice(0, 10);
}

function toTimeInput(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toTimeString().slice(0, 5);
}

function getDayOfWeek(value: string): ScheduleDayOfWeek {
    const date = new Date(value);
    const days: ScheduleDayOfWeek[] = [
        'sunday',
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
    ];

    if (Number.isNaN(date.getTime())) return 'monday';

    return days[date.getDay()];
}

function getDurationMinutes(startAt: string, endAt: string) {
    const start = new Date(startAt);
    const end = new Date(endAt);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;

    return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

function getCoachFullName(session: BackendScheduleSession) {
    const user = session.coach?.user;
    return (
        session.coachName ||
        `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() ||
        'Unassigned Coach'
    );
}

function toScheduleDetails(session: BackendScheduleSession): ScheduleDetailsDto {
    const sportType = normalizeBackendSportType(
        session.sportType ?? session.program?.sportType,
    );

    const date = toDateInput(session.startAt);
    const startTime = toTimeInput(session.startAt);
    const endTime = toTimeInput(session.endAt);
    const studentsCount = session.studentsCount ?? 0;

    const attendanceRecords = session.attendanceRecords ?? [];
    const attendanceStatus: ScheduleAttendanceStatus =
        attendanceRecords.length === 0
            ? 'not_taken'
            : attendanceRecords.length >= studentsCount && studentsCount > 0
              ? 'completed'
              : 'partially_taken';

    const branchName =
        session.branchName || session.branch?.name || 'Unknown Branch';
    const programName =
        session.programName || session.program?.name || 'Training Session';
    const coachName = getCoachFullName(session);

    return {
        id: session.id,
        sessionCode: session.id,
        title: programName,

        sessionType: 'regular_training',
        status: normalizeBackendStatus(session.status),
        attendanceStatus,

        sportType,

        date,
        dayOfWeek: getDayOfWeek(session.startAt),
        startTime,
        endTime,
        durationMinutes: getDurationMinutes(session.startAt, session.endAt),

        branchId: session.branchId,
        branchName,

        programId: session.programId,
        programName,

        coachId: session.coachId,
        coachName,

        facilityId: session.branchId,
        facilityName: branchName,

        studentsCount,
        capacity: session.capacity,

        createdAt: session.createdAt,
        updatedAt: session.updatedAt,

        description: session.notes ?? null,

        branch: {
            id: session.branchId,
            name: branchName,
            city: session.branch?.city ?? branchName,
            area: session.branch?.area ?? branchName,
        },

        program: {
            id: session.programId,
            programCode: session.program?.programCode ?? session.programId,
            name: programName,
            sportType,
        },

        coach: {
            id: session.coachId,
            coachCode: session.coach?.coachCode ?? session.coachId,
            fullName: coachName,
            sportSpecialty: sportType,
        },

        facility: {
            id: session.branchId,
            name: branchName,
            type: 'other',
            capacity: session.capacity,
        },

        students: attendanceRecords
            .filter((record) => record.student)
            .map((record) => {
                const student = record.student!;

                return {
                    id: student.id,
                    studentCode: student.studentCode ?? student.id,
                    fullName:
                        `${student.firstName ?? ''} ${student.lastName ?? ''}`.trim() ||
                        student.id,
                    age: 0,
                    attendanceStatus:
                        String(record.status ?? '').toLowerCase() === 'present'
                            ? 'present'
                            : String(record.status ?? '').toLowerCase() === 'absent'
                              ? 'absent'
                              : String(record.status ?? '').toLowerCase() === 'late'
                                ? 'late'
                                : String(record.status ?? '').toLowerCase() === 'excused'
                                  ? 'excused'
                                  : 'not_marked',
                };
            }),

        notes: session.notes ?? null,
        cancellationReason: null,
        postponementReason: null,
    };
}

function toApiListItem(session: BackendScheduleSession): ScheduleListItemDto {
    const details = toScheduleDetails(session);
    const {
        description,
        branch,
        program,
        coach,
        facility,
        students,
        notes,
        cancellationReason,
        postponementReason,
        ...listItem
    } = details;

    return listItem;
}

function getApiSummary(sessions: ScheduleListItemDto[]): ScheduleSummaryDto {
    const today = new Date().toISOString().slice(0, 10);
    const upcomingSessions = sessions.filter((session) => session.date >= today).length;

    const attendanceCompletedSessions = sessions.filter(
        (session) => session.attendanceStatus === 'completed',
    ).length;

    const attendancePendingSessions = sessions.filter(
        (session) => session.attendanceStatus !== 'completed',
    ).length;

    return {
        totalSessions: sessions.length,
        scheduledSessions: sessions.filter((session) => session.status === 'scheduled').length,
        completedSessions: sessions.filter((session) => session.status === 'completed').length,
        cancelledSessions: sessions.filter((session) => session.status === 'cancelled').length,
        postponedSessions: sessions.filter((session) => session.status === 'postponed').length,
        todaySessions: sessions.filter((session) => session.date === today).length,
        upcomingSessions,
        totalStudentsScheduled: sessions.reduce(
            (total, session) => total + session.studentsCount,
            0,
        ),
        averageCapacityUsage: sessions.length
            ? Math.round(
                  sessions.reduce(
                      (total, session) =>
                          total +
                          (session.capacity
                              ? Math.round(
                                    (session.studentsCount / session.capacity) * 100,
                                )
                              : 0),
                      0,
                  ) / sessions.length,
              )
            : 0,
        attendanceCompletedSessions,
        attendancePendingSessions,
    };
}

function toBackendPayload(payload: CreateScheduleSessionRequestDto | UpdateScheduleSessionRequestDto) {
    const date = payload.date;
    const startTime = payload.startTime;
    const endTime = payload.endTime;

    return {
        ...(payload.branchId !== undefined ? { branchId: payload.branchId } : {}),
        ...(payload.programId !== undefined ? { programId: payload.programId } : {}),
        ...(payload.coachId !== undefined ? { coachId: payload.coachId } : {}),
        ...(date && startTime ? { startAt: `${date}T${startTime}:00` } : {}),
        ...(date && endTime ? { endAt: `${date}T${endTime}:00` } : {}),
        ...(payload.capacity !== undefined ? { capacity: Number(payload.capacity) } : {}),
        ...(payload.status !== undefined
            ? { status: String(payload.status).toUpperCase() }
            : {}),
        ...(payload.notes !== undefined || payload.description !== undefined
            ? { notes: payload.notes ?? payload.description ?? null }
            : {}),
    };
}


export async function getScheduleList(
    filters?: ScheduleFiltersDto,
): Promise<ScheduleListResponseDto> {
    const query = new URLSearchParams();

    if (filters?.branchId && filters.branchId !== 'all') {
        query.set('branchId', filters.branchId);
    }

    if (filters?.programId && filters.programId !== 'all') {
        query.set('programId', filters.programId);
    }

    if (filters?.dateFrom) {
        query.set('dateFrom', filters.dateFrom);
    }

    if (filters?.dateTo) {
        query.set('dateTo', filters.dateTo);
    }

    const response = await getJson<
        BackendPaginatedResponse<BackendScheduleSession> |
        BackendScheduleSession[] |
        BackendSuccess<BackendPaginatedResponse<BackendScheduleSession>>
    >(`${ENDPOINTS.admin.schedule.list}${query.toString() ? `?${query}` : ''}`);

    const unwrapped = unwrapBackend(response);
    const sessions = extractBackendItems(unwrapped).map(toApiListItem);

    const filteredSessions = filterScheduleSessions(sessions, filters);

    return {
        summary: getApiSummary(sessions),
        sessions: filteredSessions,
    };
}

export async function getScheduleSessionById(
    sessionId: string,
): Promise<ScheduleDetailsDto | null> {
    const response = await getJson<
        BackendSuccess<BackendScheduleSession> | BackendScheduleSession
    >(ENDPOINTS.admin.schedule.detail(sessionId));

    return toScheduleDetails(unwrapBackend(response));
}

export async function createScheduleSession(
    payload: CreateScheduleSessionRequestDto,
): Promise<ScheduleDetailsDto> {
    const response = await postJson<
        BackendSuccess<BackendScheduleSession> | BackendScheduleSession,
        ReturnType<typeof toBackendPayload>
    >(ENDPOINTS.admin.schedule.list, toBackendPayload(payload));

    return toScheduleDetails(unwrapBackend(response));
}

export async function updateScheduleSession(
    sessionId: string,
    payload: UpdateScheduleSessionRequestDto,
): Promise<ScheduleDetailsDto | null> {
    const response = await patchJson<
        BackendSuccess<BackendScheduleSession> | BackendScheduleSession,
        ReturnType<typeof toBackendPayload>
    >(ENDPOINTS.admin.schedule.detail(sessionId), toBackendPayload(payload));

    return toScheduleDetails(unwrapBackend(response));
}

export async function deleteScheduleSession(
    sessionId: string,
): Promise<DeleteScheduleSessionResponseDto> {
    const response = await deleteJson<
        BackendSuccess<DeleteScheduleSessionResponseDto> | DeleteScheduleSessionResponseDto
    >(ENDPOINTS.admin.schedule.detail(sessionId));

    return unwrapBackend(response);
}
