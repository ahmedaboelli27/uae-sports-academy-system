import { z } from 'zod';

export const createCoachSchema = z.object({
  userId: z.string().min(1),
  coachCode: z.string().optional(),
  fullName: z.string().optional(),
  phone: z.string().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  email: z.string().email().optional(),
  nationality: z.string().optional().nullable(),
  experienceYears: z.number().optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE']).optional().default('ACTIVE'),
  bio: z.string().optional().nullable(),
  specialties: z.array(z.string()).default([]),
  licenseNumber: z.string().optional().nullable(),
  availabilityStatus: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  skillLevel: z.string().optional().nullable(),
  employmentType: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  languages: z.array(z.string()).optional(),
  notes: z.string().optional().nullable(),
  branchIds: z.array(z.string()).optional(),
  programIds: z.array(z.string()).optional(),
});

export const updateCoachSchema = createCoachSchema.partial().omit({ userId: true });
