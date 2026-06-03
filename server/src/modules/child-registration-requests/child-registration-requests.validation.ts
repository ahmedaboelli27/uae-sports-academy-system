import { z } from 'zod';

export const submitChildRequestSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  dateOfBirth: z.string().min(1),
  gender: z.enum(['MALE', 'FEMALE', 'male', 'female']).optional().nullable(),
  branchId: z.string().optional().nullable(),
  programId: z.string().optional().nullable(),
  photoUrl: z.string().optional().nullable(),
  medicalNotes: z.string().optional().nullable(),
});
