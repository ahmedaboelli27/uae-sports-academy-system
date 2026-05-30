import { ENDPOINTS } from '@/services/api/endpoints';
import { axiosClient } from '@/services/api/axios-client';
import { getJson, patchJson } from '@/services/api/http';
import type { UserRole } from '@/types/role.types';

export interface ProfileUserDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  locale?: string | null;
  status?: string | null;
  parentId?: string | null;
  coachId?: string | null;
  nationality?: string | null;
}

export interface UpdateProfilePayloadDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string | null;
  locale?: string | null;
  nationality?: string | null;
}

export interface ChangePasswordPayloadDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface BackendSuccess<T> {
  success: boolean;
  message?: string;
  data: T;
}

function normalizeRole(role: string | null | undefined): UserRole {
  const normalized = role?.toLowerCase();

  if (
    normalized === 'admin' ||
    normalized === 'parent' ||
    normalized === 'coach' ||
    normalized === 'accountant'
  ) {
    return normalized;
  }

  return 'guest';
}

function normalizeProfile(user: ProfileUserDto): ProfileUserDto {
  return {
    ...user,
    role: normalizeRole(user.role),
  };
}

export async function getProfile(): Promise<ProfileUserDto> {
  const profile = await getJson<ProfileUserDto>(ENDPOINTS.profile.detail);
  return normalizeProfile(profile);
}

export async function updateProfile(
  payload: UpdateProfilePayloadDto,
): Promise<ProfileUserDto> {
  const profile = await patchJson<ProfileUserDto, UpdateProfilePayloadDto>(
    ENDPOINTS.profile.update,
    payload,
  );

  return normalizeProfile(profile);
}

export async function changePassword(payload: ChangePasswordPayloadDto) {
  return patchJson<{ changed: boolean }, ChangePasswordPayloadDto>(
    ENDPOINTS.profile.changePassword,
    payload,
  );
}

export async function uploadAvatar(file: File): Promise<ProfileUserDto> {
  const formData = new FormData();
  formData.append('avatar', file);

  const { data } = await axiosClient.post<BackendSuccess<ProfileUserDto>>(
    ENDPOINTS.profile.avatar,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  );

  return normalizeProfile(data.data);
}
