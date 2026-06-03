import { ENDPOINTS } from '@/services/api/endpoints';
import { deleteJson, getJson, patchJson, postJson } from '@/services/api/http';

import type {
  BranchDetailsDto,
  BranchListItemDto,
  BranchesFiltersDto,
  BranchesListResponseDto,
  BranchesSummaryDto,
  CreateBranchRequestDto,
  DeleteBranchResponseDto,
  UpdateBranchRequestDto,
} from '../types/branches.dto';

interface BackendListResponse<T> {
  items?: T[];
  data?: T[];
}

interface BackendBranch {
  id: string;
  branchCode: string;
  name: string;
  type?: string | null;
  city: string;
  emirate?: string | null;
  area?: string | null;
  address: string;
  phone?: string | null;
  email?: string | null;
  status: string;
  managerName?: string | null;
  managerPhone?: string | null;
  capacity?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
  notes?: string | null;
  rating?: number | null;
  utilizationRate?: number | null;
  createdAt: string;
  updatedAt: string;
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

function normalizeStatus(status: string): BranchListItemDto['status'] {
  const value = status.toLowerCase();

  if (value === 'inactive') return 'inactive';
  if (value === 'archived') return 'archived';
  if (value === 'coming_soon' || value === 'under_maintenance') {
    return 'under_maintenance';
  }

  return 'active';
}

function normalizeCity(city: string): BranchListItemDto['city'] {
  const value = city.toLowerCase().replace(/\s+/g, '_');

  if (value === 'abu_dhabi') return 'abu_dhabi';
  if (value === 'sharjah') return 'sharjah';
  if (value === 'ajman') return 'ajman';
  if (value === 'ras_al_khaimah') return 'ras_al_khaimah';
  if (value === 'fujairah') return 'fujairah';
  if (value === 'umm_al_quwain') return 'umm_al_quwain';
  if (value === 'al_ain') return 'al_ain';

  return 'dubai';
}

function normalizeType(type?: string | null): BranchListItemDto['type'] {
  const value = String(type ?? 'main').toLowerCase();

  if (value === 'satellite') return 'satellite';
  if (value === 'partner') return 'partner';
  if (value === 'temporary') return 'temporary';

  return 'main';
}

function toListItem(branch: BackendBranch): BranchListItemDto {
  return {
    id: branch.id,
    branchCode: branch.branchCode,
    name: branch.name,
    type: normalizeType(branch.type),

    city: normalizeCity(branch.city),
    area: branch.area ?? branch.emirate ?? branch.city,
    address: branch.address,

    phone: branch.phone ?? '',
    email: branch.email ?? '',

    status: normalizeStatus(branch.status),

    managerName: branch.managerName ?? 'Not assigned',
    managerPhone: branch.managerPhone ?? '',

    programsCount: 0,
    coachesCount: 0,
    studentsCount: 0,

    capacity: branch.capacity ?? 0,
    utilizationRate: branch.utilizationRate ?? 0,

    facilitiesCount: 0,
    weeklySessionsCount: 0,

    rating: branch.rating ?? 0,

    createdAt: branch.createdAt,
    updatedAt: branch.updatedAt,
  };
}

function toDetails(branch: BackendBranch): BranchDetailsDto {
  return {
    ...toListItem(branch),

    latitude: branch.latitude ?? null,
    longitude: branch.longitude ?? null,

    description: branch.description ?? null,

    facilities: [],
    operatingHours: [],

    programs: [],
    coaches: [],
    schedule: [],

    performanceMetrics: [
      {
        id: `${branch.id}-utilization`,
        title: 'Utilization Rate',
        value: branch.utilizationRate ?? 0,
        suffix: '%',
        description: 'Current student utilization compared to total branch capacity.',
      },
      {
        id: `${branch.id}-rating`,
        title: 'Branch Rating',
        value: branch.rating ?? 0,
        suffix: '/5',
        description: 'Average internal rating for this branch.',
      },
    ],

    notes: branch.notes ?? null,
  };
}

function getSummary(branches: BranchListItemDto[]): BranchesSummaryDto {
  const totalCapacity = branches.reduce((sum, branch) => sum + branch.capacity, 0);

  return {
    totalBranches: branches.length,
    activeBranches: branches.filter((branch) => branch.status === 'active').length,
    inactiveBranches: branches.filter((branch) => branch.status === 'inactive').length,
    maintenanceBranches: branches.filter(
      (branch) => branch.status === 'under_maintenance',
    ).length,

    totalStudents: branches.reduce((sum, branch) => sum + branch.studentsCount, 0),
    totalCoaches: branches.reduce((sum, branch) => sum + branch.coachesCount, 0),
    totalPrograms: branches.reduce((sum, branch) => sum + branch.programsCount, 0),

    totalCapacity,
    averageUtilizationRate:
      branches.length > 0
        ? Math.round(
            branches.reduce((sum, branch) => sum + branch.utilizationRate, 0) /
              branches.length,
          )
        : 0,
    averageRating:
      branches.length > 0
        ? Number(
            (
              branches.reduce((sum, branch) => sum + branch.rating, 0) /
              branches.length
            ).toFixed(1),
          )
        : 0,
  };
}

function buildQuery(filters?: BranchesFiltersDto) {
  const params = new URLSearchParams();

  if (filters?.search) params.set('search', filters.search);

  if (filters?.status && filters.status !== 'all') {
    const status =
      filters.status === 'under_maintenance'
        ? 'COMING_SOON'
        : filters.status.toUpperCase();

    params.set('status', status);
  }

  const query = params.toString();

  return query ? `?${query}` : '';
}

function toBackendCreatePayload(payload: CreateBranchRequestDto) {
  return {
    name: payload.name,
    type: payload.type,
    city: payload.city,
    emirate: payload.city,
    area: payload.area,
    address: payload.address,
    phone: payload.phone,
    email: payload.email,
    status:
      payload.status === 'under_maintenance'
        ? 'COMING_SOON'
        : (payload.status ?? 'active').toUpperCase(),
    managerName: payload.managerName,
    managerPhone: payload.managerPhone,
    capacity: payload.capacity,
    latitude: payload.latitude ?? null,
    longitude: payload.longitude ?? null,
    description: payload.description ?? null,
    notes: payload.notes ?? null,
  };
}

function toBackendUpdatePayload(payload: UpdateBranchRequestDto) {
  return {
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.type !== undefined ? { type: payload.type } : {}),
    ...(payload.city !== undefined
      ? { city: payload.city, emirate: payload.city }
      : {}),
    ...(payload.area !== undefined ? { area: payload.area } : {}),
    ...(payload.address !== undefined ? { address: payload.address } : {}),
    ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
    ...(payload.email !== undefined ? { email: payload.email } : {}),
    ...(payload.status !== undefined
      ? {
          status:
            payload.status === 'under_maintenance'
              ? 'COMING_SOON'
              : payload.status.toUpperCase(),
        }
      : {}),
    ...(payload.managerName !== undefined
      ? { managerName: payload.managerName }
      : {}),
    ...(payload.managerPhone !== undefined
      ? { managerPhone: payload.managerPhone }
      : {}),
    ...(payload.capacity !== undefined ? { capacity: payload.capacity } : {}),
    ...(payload.latitude !== undefined ? { latitude: payload.latitude } : {}),
    ...(payload.longitude !== undefined ? { longitude: payload.longitude } : {}),
    ...(payload.description !== undefined
      ? { description: payload.description }
      : {}),
    ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
    ...(payload.rating !== undefined ? { rating: payload.rating } : {}),
    ...(payload.utilizationRate !== undefined
      ? { utilizationRate: payload.utilizationRate }
      : {}),
  };
}

export async function getBranchesList(
  filters?: BranchesFiltersDto,
): Promise<BranchesListResponseDto> {
  const response = await getJson<BackendListResponse<BackendBranch> | BackendBranch[]>(
    `${ENDPOINTS.admin.branches.list}${buildQuery(filters)}`,
  );

  const branches = extractItems(response).map(toListItem);

  return {
    summary: getSummary(branches),
    branches,
  };
}

export async function getBranchById(
  branchId: string,
): Promise<BranchDetailsDto | null> {
  const response = await getJson<BackendBranch | { data: BackendBranch }>(
    ENDPOINTS.admin.branches.detail(branchId),
  );

  return toDetails(unwrap(response));
}

export async function createBranch(
  payload: CreateBranchRequestDto,
): Promise<BranchDetailsDto> {
  const response = await postJson<
    BackendBranch | { data: BackendBranch },
    ReturnType<typeof toBackendCreatePayload>
  >(ENDPOINTS.admin.branches.list, toBackendCreatePayload(payload));

  return toDetails(unwrap(response));
}

export async function updateBranch(
  branchId: string,
  payload: UpdateBranchRequestDto,
): Promise<BranchDetailsDto | null> {
  const response = await patchJson<
    BackendBranch | { data: BackendBranch },
    ReturnType<typeof toBackendUpdatePayload>
  >(ENDPOINTS.admin.branches.detail(branchId), toBackendUpdatePayload(payload));

  return toDetails(unwrap(response));
}

export async function deleteBranch(
  branchId: string,
): Promise<DeleteBranchResponseDto> {
  return deleteJson<DeleteBranchResponseDto>(
    ENDPOINTS.admin.branches.detail(branchId),
  );
}

