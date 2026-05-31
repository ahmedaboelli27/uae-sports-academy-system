import { ENDPOINTS } from '@/services/api/endpoints';
import { getJson, patchJson } from '@/services/api/http';

export interface CoachRequestDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: string;
  roleCode: string;
  createdAt: string;
  updatedAt: string;
}

interface ApiSuccess<T> {
  success: boolean;
  message?: string;
  data: T;
}

function unwrap<T>(response: T | ApiSuccess<T>): T {
  if (
    typeof response === 'object' &&
    response !== null &&
    'success' in response &&
    'data' in response
  ) {
    return (response as ApiSuccess<T>).data;
  }

  return response as T;
}

export async function getCoachRequests() {
  const response = await getJson<ApiSuccess<CoachRequestDto[]> | CoachRequestDto[]>(
    ENDPOINTS.admin.coachRequests.list,
  );

  return unwrap(response);
}

export async function approveCoachRequest(userId: string) {
  const response = await patchJson(
    ENDPOINTS.admin.coachRequests.approve(userId),
    {},
  );

  return unwrap(response);
}

export async function rejectCoachRequest(userId: string) {
  const response = await patchJson(
    ENDPOINTS.admin.coachRequests.reject(userId),
    {},
  );

  return unwrap(response);
}
