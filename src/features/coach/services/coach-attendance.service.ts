import { ENDPOINTS } from '@/services/api/endpoints';
import { postJson } from '@/services/api/http';

export type CoachAttendanceStatusPayload =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'EXCUSED';

export interface SaveCoachAttendancePayload {
  sessionId: string;
  studentId: string;
  status: CoachAttendanceStatusPayload;
  notes?: string | null;
  recordedAt?: string;
}

export async function saveCoachAttendanceRecord(
  payload: SaveCoachAttendancePayload,
) {
  return postJson(ENDPOINTS.coachPortal.attendance, {
    ...payload,
    recordedAt: payload.recordedAt ?? new Date().toISOString(),
  });
}



