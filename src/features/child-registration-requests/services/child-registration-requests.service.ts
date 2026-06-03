import { ENDPOINTS } from '@/services/api/endpoints';
import { getJson, patchJson, postJson } from '@/services/api/http';

export interface ChildRegistrationRequestDto {
  id: string;
  parentId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender?: 'MALE' | 'FEMALE' | null;
  branchId?: string | null;
  programId?: string | null;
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
  medicalNotes?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  updatedAt: string;
  parent?: {
    user?: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string | null;
    } | null;
  } | null;
}

export interface SubmitChildRegistrationRequestPayload {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender?: 'MALE' | 'FEMALE';
  branchId?: string | null;
  programId?: string | null;
  photoUrl?: string | null;
  medicalNotes?: string | null;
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

export async function submitChildRegistrationRequest(
  payload: SubmitChildRegistrationRequestPayload,
) {
  const response = await postJson<
    ApiSuccess<ChildRegistrationRequestDto> | ChildRegistrationRequestDto,
    SubmitChildRegistrationRequestPayload
  >(ENDPOINTS.admin.childRegistrationRequests.submit, payload);

  return unwrap(response);
}

export async function getChildRegistrationRequests() {
  const response = await getJson<
    ApiSuccess<ChildRegistrationRequestDto[]> | ChildRegistrationRequestDto[]
  >(ENDPOINTS.admin.childRegistrationRequests.list);

  return unwrap(response);
}

export async function approveChildRegistrationRequest(id: string) {
  const response = await patchJson(
    ENDPOINTS.admin.childRegistrationRequests.approve(id),
    {},
  );

  return unwrap(response);
}

export async function rejectChildRegistrationRequest(id: string) {
  const response = await patchJson(
    ENDPOINTS.admin.childRegistrationRequests.reject(id),
    {},
  );

  return unwrap(response);
}
