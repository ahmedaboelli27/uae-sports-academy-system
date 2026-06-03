import { ENDPOINTS } from '@/services/api/endpoints';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api/http';

import type {
  CreateParentRequestDto,
  DeleteParentResponseDto,
  FilterOptionDto,
  ParentDetailsDto,
  ParentListItemDto,
  ParentsFiltersDto,
  ParentsListResponseDto,
  ParentsSummaryDto,
  UpdateParentRequestDto,
} from '../types/parents.dto';

interface BackendListResponse<T> {
  items?: T[];
  data?: T[];
  meta?: unknown;
}

interface BackendParent {
  id: string;
  parentCode: string;
  status: string;
  emergencyContact: string | null;
  address: string | null;
  city: string | null;
  emirate: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string | null;
  } | null;
  students?: Array<{
    id: string;
    studentCode: string;
    firstName?: string;
    lastName?: string;
    dateOfBirth?: string;
    status?: string;
    branch?: {
      name?: string;
      branchName?: string;
    } | null;
    program?: {
      name?: string;
      title?: string;
    } | null;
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

function getFullName(firstName?: string, lastName?: string) {
  return `${firstName ?? ''} ${lastName ?? ''}`.trim();
}

function calculateAge(dateOfBirth?: string) {
  if (!dateOfBirth) return 0;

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

function normalizeStatus(status: string): ParentListItemDto['status'] {
  const value = status.toLowerCase();

  if (value === 'inactive') return 'inactive';
  if (value === 'blocked' || value === 'suspended') return 'blocked';
  if (value === 'archived') return 'archived';

  return 'active';
}

function toParentDetails(parent: BackendParent): ParentDetailsDto {
  const fullName =
    getFullName(parent.user?.firstName, parent.user?.lastName) ||
    parent.parentCode ||
    'Unknown Parent';

  const children = parent.students ?? [];
  const activeChildren = children.filter(
    (child) => String(child.status ?? '').toLowerCase() === 'active',
  );

  return {
    id: parent.id,

    fullName,
    phone: parent.user?.phone ?? '',
    email: parent.user?.email ?? '',
    city: parent.city ?? parent.emirate ?? '',

    status: normalizeStatus(parent.status),
    paymentStatus: 'paid',
    preferredContactMethod: 'whatsapp',

    childrenCount: children.length,
    activeSubscriptionsCount: activeChildren.length,
    pendingPaymentsCount: 0,
    overduePaymentsCount: 0,

    totalPaidAmount: 0,
    totalOutstandingAmount: 0,
    currency: 'AED',

    lastContactDate: null,
    createdAt: parent.createdAt,
    updatedAt: parent.updatedAt,

    address: parent.address,
    notes: null,

    emergencyContactName: parent.emergencyContact,
    emergencyContactPhone: parent.emergencyContact,

    children: children.map((child) => ({
      id: child.id,
      studentCode: child.studentCode,
      fullName:
        getFullName(child.firstName, child.lastName) || child.studentCode,
      age: calculateAge(child.dateOfBirth),
      programName:
        child.program?.name ?? child.program?.title ?? 'No program assigned',
      branchName:
        child.branch?.name ?? child.branch?.branchName ?? 'No branch assigned',
      subscriptionStatus: 'not_started',
      paymentStatus: 'pending',
    })),

    recentPayments: [],
    communicationHistory: [],
  };
}

function toListItem(parent: BackendParent): ParentListItemDto {
  const details = toParentDetails(parent);

  return {
    id: details.id,
    fullName: details.fullName,
    phone: details.phone,
    email: details.email,
    city: details.city,

    status: details.status,
    paymentStatus: details.paymentStatus,
    preferredContactMethod: details.preferredContactMethod,

    childrenCount: details.childrenCount,
    activeSubscriptionsCount: details.activeSubscriptionsCount,
    pendingPaymentsCount: details.pendingPaymentsCount,
    overduePaymentsCount: details.overduePaymentsCount,

    totalPaidAmount: details.totalPaidAmount,
    totalOutstandingAmount: details.totalOutstandingAmount,
    currency: details.currency,

    lastContactDate: details.lastContactDate,
    createdAt: details.createdAt,
    updatedAt: details.updatedAt,
  };
}

function getParentsSummary(parents: ParentListItemDto[]): ParentsSummaryDto {
  return {
    totalParents: parents.length,
    activeParents: parents.filter((parent) => parent.status === 'active').length,
    inactiveParents: parents.filter((parent) => parent.status === 'inactive').length,
    parentsWithPendingPayments: parents.filter(
      (parent) => parent.pendingPaymentsCount > 0,
    ).length,
    parentsWithOverduePayments: parents.filter(
      (parent) => parent.overduePaymentsCount > 0,
    ).length,
    parentsWithMultipleChildren: parents.filter(
      (parent) => parent.childrenCount > 1,
    ).length,
    totalOutstandingAmount: parents.reduce(
      (total, parent) => total + parent.totalOutstandingAmount,
      0,
    ),
    currency: 'AED',
  };
}

function getCityOptions(parents: ParentListItemDto[]): FilterOptionDto[] {
  const cities = new Map<string, string>();

  parents.forEach((parent) => {
    if (parent.city) {
      cities.set(parent.city, parent.city);
    }
  });

  return Array.from(cities.entries()).map(([value, label]) => ({
    value,
    label,
  }));
}

function buildQuery(filters?: ParentsFiltersDto) {
  const params = new URLSearchParams();

  if (filters?.search) params.set('search', filters.search);

  if (filters?.status && filters.status !== 'all') {
    params.set('status', filters.status.toUpperCase());
  }

  const query = params.toString();

  return query ? `?${query}` : '';
}

function toBackendCreatePayload(payload: CreateParentRequestDto) {
  return {
    fullName: payload.fullName,
    email: payload.email,
    phone: payload.phone,
    city: payload.city,
    emirate: payload.city,
    status: (payload.status ?? 'active').toUpperCase(),
    preferredContactMethod: payload.preferredContactMethod,
    address: payload.address ?? null,
    notes: payload.notes ?? null,
    emergencyContactName: payload.emergencyContactName ?? null,
    emergencyContactPhone: payload.emergencyContactPhone ?? null,
  };
}

function toBackendUpdatePayload(payload: UpdateParentRequestDto) {
  return {
    ...(payload.fullName !== undefined ? { fullName: payload.fullName } : {}),
    ...(payload.email !== undefined ? { email: payload.email } : {}),
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    ...(payload.city !== undefined
      ? { city: payload.city, emirate: payload.city }
      : {}),
    ...(payload.status !== undefined
      ? { status: payload.status.toUpperCase() }
      : {}),
    ...(payload.preferredContactMethod !== undefined
      ? { preferredContactMethod: payload.preferredContactMethod }
      : {}),
    ...(payload.address !== undefined ? { address: payload.address } : {}),
    ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
    ...(payload.emergencyContactName !== undefined
      ? { emergencyContactName: payload.emergencyContactName }
      : {}),
    ...(payload.emergencyContactPhone !== undefined
      ? { emergencyContactPhone: payload.emergencyContactPhone }
      : {}),
  };
}

export async function getParentsList(
  filters?: ParentsFiltersDto,
): Promise<ParentsListResponseDto> {
  const response = await getJson<BackendListResponse<BackendParent> | BackendParent[]>(
    `${ENDPOINTS.admin.parents.list}${buildQuery(filters)}`,
  );

  const backendParents = extractItems(response);
  const parents = backendParents.map(toListItem);

  return {
    summary: getParentsSummary(parents),
    parents,
    filters: {
      cities: getCityOptions(parents),
    },
  };
}

export async function getParentById(
  parentId: string,
): Promise<ParentDetailsDto | null> {
  const response = await getJson<BackendParent | { data: BackendParent }>(
    ENDPOINTS.admin.parents.detail(parentId),
  );

  const parent = unwrap(response);

  return parent ? toParentDetails(parent) : null;
}

export async function createParent(
  payload: CreateParentRequestDto,
): Promise<ParentDetailsDto> {
  const response = await postJson<
    BackendParent | { data: BackendParent },
    ReturnType<typeof toBackendCreatePayload>
  >(ENDPOINTS.admin.parents.list, toBackendCreatePayload(payload));

  return toParentDetails(unwrap(response));
}

export async function updateParent(
  parentId: string,
  payload: UpdateParentRequestDto,
): Promise<ParentDetailsDto | null> {
  const response = await patchJson<
    BackendParent | { data: BackendParent },
    ReturnType<typeof toBackendUpdatePayload>
  >(ENDPOINTS.admin.parents.detail(parentId), toBackendUpdatePayload(payload));

  return toParentDetails(unwrap(response));
}

export async function deleteParent(
  parentId: string,
): Promise<DeleteParentResponseDto> {
  return deleteJson<DeleteParentResponseDto>(
    ENDPOINTS.admin.parents.detail(parentId),
  );
}
